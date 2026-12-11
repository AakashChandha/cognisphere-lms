"use client";

import * as React from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface FilterSelectProps {
  /** Option value to label, in display order. */
  items: Record<string, string>;
  value: string;
  onChange: (value: string) => void;
  /** Shown as a small caption above the select. */
  label?: string;
  /** Accessible name when there is no visible label. */
  ariaLabel?: string;
  /** Width classes for the trigger. */
  className?: string;
}

/** A single-choice filter dropdown for list pages. */
export function FilterSelect({ items, value, onChange, label, ariaLabel, className }: FilterSelectProps) {
  const id = React.useId();

  const select = (
    <Select items={items} value={value} onValueChange={(next) => next !== null && onChange(next)}>
      <SelectTrigger id={label ? id : undefined} className={className} aria-label={ariaLabel}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(items).map(([itemValue, itemLabel]) => (
          <SelectItem key={itemValue} value={itemValue}>
            {itemLabel}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  if (!label) return select;

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      {select}
    </div>
  );
}
