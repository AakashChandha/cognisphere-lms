import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, Matches, MaxLength } from 'class-validator';

export class SignatureDto {
  @ApiProperty({ description: 'Small PNG as a data URL' })
  @MaxLength(80_000, { message: 'The signature image is too large' })
  @Matches(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/, { message: 'The signature must be a PNG image' })
  image: string;
}

export class DirectorDto {
  @ApiProperty()
  @IsBoolean()
  isDirector: boolean;
}
