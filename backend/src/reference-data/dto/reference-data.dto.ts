import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches } from 'class-validator';

export class CountryDto {
  @ApiProperty({ example: 'EG' }) code: string;
  @ApiProperty({ example: 'Egypt' }) name: string;
  @ApiProperty({ example: 'EGP' }) currencyCode: string;
}

export class CityDto {
  @ApiProperty({ example: 'cairo' }) id: string;
  @ApiProperty({ example: 'Cairo' }) name: string;
  @ApiProperty({ example: 'EG' }) countryCode: string;
}

export class CurrencyDto {
  @ApiProperty({ example: 'EGP' }) code: string;
}

export class AttractionDto {
  @ApiProperty({ example: 'giza-pyramids' }) id: string;
  @ApiProperty({ example: 'Pyramids of Giza' }) name: string;
  @ApiProperty({ example: 'cairo' }) cityId: string;
}

export class CityQueryDto {
  @ApiPropertyOptional({ description: 'Only cities of this country.' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z]{2}$/, { message: 'countryCode must be two letters' })
  countryCode?: string;
}

export class AttractionQueryDto {
  @ApiPropertyOptional({ description: 'Only attractions in this city.' })
  @IsOptional()
  @IsString()
  cityId?: string;
}
