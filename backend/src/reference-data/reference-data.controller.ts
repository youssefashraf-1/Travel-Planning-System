import { Controller, Get, Query } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Model } from 'mongoose';
import {
  AttractionDto,
  AttractionQueryDto,
  CityDto,
  CityQueryDto,
  CountryDto,
  CurrencyDto,
} from './dto/reference-data.dto';
import { Attraction } from './schemas/attraction.schema';
import { City } from './schemas/city.schema';
import { Country } from './schemas/country.schema';
import { Currency } from './schemas/currency.schema';

/**
 * GEN-07: the official reference records, read-only and public, so forms
 * (hotel search, itineraries) offer only seeded countries, cities,
 * currencies and attractions. The lists are small, so no paging.
 */
@ApiTags('Reference data')
@Controller()
export class ReferenceDataController {
  constructor(
    @InjectModel(Country.name) private readonly countries: Model<Country>,
    @InjectModel(City.name) private readonly cities: Model<City>,
    @InjectModel(Currency.name) private readonly currencies: Model<Currency>,
    @InjectModel(Attraction.name)
    private readonly attractions: Model<Attraction>,
  ) {}

  @Get('countries')
  @ApiOperation({ summary: 'Official countries (GEN-07)' })
  @ApiOkResponse({ type: [CountryDto] })
  async listCountries(): Promise<CountryDto[]> {
    const rows = await this.countries.find().sort({ name: 1 }).lean().exec();
    return rows.map((c) => ({
      code: c._id,
      name: c.name,
      currencyCode: c.currencyCode,
    }));
  }

  @Get('cities')
  @ApiOperation({
    summary: 'Official cities, optionally of one country (GEN-07)',
  })
  @ApiOkResponse({ type: [CityDto] })
  @ApiBadRequestResponse({ description: 'Invalid countryCode.' })
  async listCities(@Query() query: CityQueryDto): Promise<CityDto[]> {
    const rows = await this.cities
      .find(query.countryCode ? { countryCode: query.countryCode } : {})
      .sort({ name: 1 })
      .lean()
      .exec();
    return rows.map((c) => ({
      id: c._id,
      name: c.name,
      countryCode: c.countryCode,
    }));
  }

  @Get('currencies')
  @ApiOperation({ summary: 'Supported currencies (GEN-07)' })
  @ApiOkResponse({ type: [CurrencyDto] })
  async listCurrencies(): Promise<CurrencyDto[]> {
    const rows = await this.currencies.find().sort({ _id: 1 }).lean().exec();
    return rows.map((c) => ({ code: c._id }));
  }

  @Get('attractions')
  @ApiOperation({
    summary: 'Official attractions, optionally of one city (GEN-07)',
  })
  @ApiOkResponse({ type: [AttractionDto] })
  async listAttractions(
    @Query() query: AttractionQueryDto,
  ): Promise<AttractionDto[]> {
    const rows = await this.attractions
      .find(query.cityId ? { cityId: query.cityId } : {})
      .sort({ name: 1 })
      .lean()
      .exec();
    return rows.map((a) => ({ id: a._id, name: a.name, cityId: a.cityId }));
  }
}
