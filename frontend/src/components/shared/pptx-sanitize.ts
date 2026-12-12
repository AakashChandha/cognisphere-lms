/**
 * Repairs a PPTX package before it is handed to pptx-preview.
 *
 * pptx-preview walks every <Override> in [Content_Types].xml and calls
 * `zip.files[part].async()` without checking the part exists. Decks generated
 * by PptxGenJS (and some other tools) declare slideMaster1..N.xml but ship only
 * slideMaster1.xml, so that call throws, the loader swallows it, no slides load
 * and the renderer then crashes on `slides[0].background`.
 *
 * PowerPoint itself ignores such dangling overrides, so dropping them changes
 * nothing about how the deck looks. A package with nothing to fix is returned
 * as the original buffer, untouched.
 */
import JSZip from "jszip";

const CONTENT_TYPES = "[Content_Types].xml";

/** Matches both `<Override ... />` and `<Override ...></Override>`. */
const OVERRIDE = /<Override\b[^>]*?(?:\/>|>\s*<\/Override\s*>)/g;
const PART_NAME = /\bPartName\s*=\s*(["'])(.*?)\1/;

/** Returns the part names (without leading "/") of overrides that point at nothing. */
export function findDanglingOverrides(contentTypesXml: string, hasPart: (path: string) => boolean): string[] {
  const missing: string[] = [];
  for (const match of contentTypesXml.matchAll(OVERRIDE)) {
    const partName = PART_NAME.exec(match[0])?.[2];
    if (!partName) continue;
    const path = decodeURIComponent(partName.replace(/^\//, ""));
    if (!hasPart(path)) missing.push(path);
  }
  return missing;
}

export async function sanitizePptx(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    // Not a readable zip: let the viewer report it in its own words.
    return buffer;
  }

  const contentTypesFile = zip.file(CONTENT_TYPES);
  if (!contentTypesFile) return buffer;

  const xml = await contentTypesFile.async("string");
  // Zip entry names are case-sensitive, but OPC part names are not.
  const parts = new Set(
    Object.keys(zip.files)
      .filter((name) => !zip.files[name].dir)
      .map((name) => name.toLowerCase()),
  );
  const hasPart = (path: string) => parts.has(path.toLowerCase());

  const dangling = findDanglingOverrides(xml, hasPart).length > 0;
  if (dangling) {
    const cleaned = xml.replace(OVERRIDE, (override) => {
      const partName = PART_NAME.exec(override)?.[2];
      if (!partName) return override;
      return hasPart(decodeURIComponent(partName.replace(/^\//, ""))) ? override : "";
    });
    zip.file(CONTENT_TYPES, cleaned);
  }

  const retitled = await renameOrphanCentredTitles(zip);
  const marked = await markTemplateShapes(zip);
  const recoloured = await applyColourOverrides(zip);
  if (!dangling && !retitled && !marked && !recoloured) return buffer;
  return zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
}

export const SLIDE = /^ppt\/slides\/slide\d+\.xml$/;
const CENTRED_TITLE = /(<p:ph\b[^>]*?\btype\s*=\s*)(["'])ctrTitle\2/g;
const RELATIONSHIP = /<Relationship\b[^>]*>/g;
const TARGET = /\bTarget\s*=\s*(["'])(.*?)\1/;

/** Returns the part a slide relationship points at (the first one `pick` accepts), if the package has it. */
export async function slideRelPart(
  zip: JSZip,
  slide: string,
  pick: (relationship: string) => boolean,
): Promise<JSZip.JSZipObject | undefined> {
  const rels = await zip.file(slide.replace("slides/", "slides/_rels/") + ".rels")?.async("string");
  const rel = rels?.match(RELATIONSHIP)?.find(pick);
  const target = rel && TARGET.exec(rel)?.[2];
  if (!target) return undefined;
  return zip.file(decodeURIComponent(new URL(target, `file:///${slide}`).pathname.slice(1))) ?? undefined;
}

/** Returns the XML of the layout a slide is built on, if the package has it. */
async function readLayoutOf(zip: JSZip, slide: string): Promise<string | undefined> {
  return (await slideRelPart(zip, slide, (rel) => /\/slideLayout["']/.test(rel)))?.async("string");
}

/**
 * pptx-preview positions a placeholder with no size of its own by finding the
 * same placeholder type on the slide's layout, and throws when there is none;
 * that one slide then loses the whole deck. Keynote exports title slides as
 * `ctrTitle` over a layout that only has `title`. PowerPoint treats the two as
 * the same placeholder (and the library styles them alike), so renaming the
 * slide's one to `title` changes nothing about how it looks.
 */
async function renameOrphanCentredTitles(zip: JSZip): Promise<boolean> {
  let changed = false;
  for (const name of Object.keys(zip.files).filter((n) => SLIDE.test(n))) {
    const slide = await zip.files[name].async("string");
    if (slide.search(CENTRED_TITLE) === -1) continue;

    const layout = await readLayoutOf(zip, name);
    if (layout === undefined || layout.search(CENTRED_TITLE) !== -1) continue;

    zip.file(name, slide.replace(CENTRED_TITLE, "$1$2title$2"));
    changed = true;
  }
  return changed;
}

const TEMPLATE = /^ppt\/(?:slideLayouts\/slideLayout|slideMasters\/slideMaster)\d+\.xml$/;
const SHAPE_PROPS = /<p:nv(?:Sp|CxnSp)Pr>[\s\S]*?<\/p:nv(?:Sp|CxnSp)Pr>/g;
const HIDES_TEMPLATE_SHAPES = /\bshowMasterSp\s*=\s*["'](?:0|false)["']/;

/**
 * pptx-preview draws a layout's or master's own shapes (bars, rules, panels)
 * only when they carry `userDrawn="1"`, a hint PowerPoint usually leaves out,
 * so template decoration goes missing. PowerPoint draws them all, so mark every
 * non-placeholder shape as user drawn. The library ignores showMasterSp, so if
 * any slide or layout hides these shapes, leave them as they are rather than
 * show what the author hid.
 */
async function markTemplateShapes(zip: JSZip): Promise<boolean> {
  const names = Object.keys(zip.files);
  for (const name of names.filter((n) => SLIDE.test(n) || TEMPLATE.test(n))) {
    if (HIDES_TEMPLATE_SHAPES.test(await zip.files[name].async("string"))) return false;
  }

  let changed = false;
  for (const name of names.filter((n) => TEMPLATE.test(n))) {
    const xml = await zip.files[name].async("string");
    const marked = xml.replace(SHAPE_PROPS, (props) =>
      props.includes("<p:ph") || props.includes("userDrawn") ? props : props.replace("<p:nvPr", '<p:nvPr userDrawn="1"'),
    );
    if (marked === xml) continue;
    zip.file(name, marked);
    changed = true;
  }
  return changed;
}

const LAYOUT = /^ppt\/slideLayouts\/slideLayout\d+\.xml$/;
const COLOUR_OVERRIDE = /<a:overrideClrMapping\b([^>]*)>/;
const ATTRIBUTE = /(\w+)\s*=\s*["'](\w+)["']/g;
const SCHEME_COLOUR = /(<a:schemeClr\s+val\s*=\s*)(["'])(\w+)\2/g;

/**
 * A layout (or slide) can remap scheme colours, e.g. a dark title layout where
 * `bg2` means the theme's dk2 rather than lt2. pptx-preview always uses the
 * master's mapping, so such text comes out in the wrong colour, often near
 * invisible. Write the remapped theme colour (`dk2`) straight into the layout
 * and the slides built on it; the master mapping leaves those names alone.
 * Colours a slide inherits from the master itself are not covered.
 */
async function applyColourOverrides(zip: JSZip): Promise<boolean> {
  const remap = (xml: string, override?: string) => {
    if (!override) return xml;
    const map = new Map([...override.matchAll(ATTRIBUTE)].map((m) => [m[1], m[2]]));
    return xml.replace(SCHEME_COLOUR, (clr, start, quote, name) =>
      map.has(name) ? `${start}${quote}${map.get(name)}${quote}` : clr,
    );
  };

  let changed = false;
  for (const name of Object.keys(zip.files).filter((n) => LAYOUT.test(n) || SLIDE.test(n))) {
    const xml = await zip.files[name].async("string");
    let override = COLOUR_OVERRIDE.exec(xml)?.[1];
    if (!override && SLIDE.test(name)) override = COLOUR_OVERRIDE.exec((await readLayoutOf(zip, name)) ?? "")?.[1];
    const remapped = remap(xml, override);
    if (remapped === xml) continue;
    zip.file(name, remapped);
    changed = true;
  }
  return changed;
}
