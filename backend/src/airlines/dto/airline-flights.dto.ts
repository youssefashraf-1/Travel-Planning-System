import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PageInfoDto, PageQueryDto } from '../../common/pagination';
import { CabinClass } from '../../flights/schemas/cabin-inventory.schema';
import { FlightStatus } from '../../flights/schemas/flight.schema';

export class AirlineFlightsQueryDto extends PageQueryDto {
  @ApiPropertyOptional({
    enum: FlightStatus,
    description:
      'scheduled: future, bookable. departed: departure time passed. cancelled. Omit for all.',
  })
  @IsOptional()
  @IsEnum(FlightStatus)
  status?: FlightStatus;
}

export class AirlineFlightAirportDto {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'CAI' }) iataCode: string;
  @ApiProperty() name: string;
  @ApiProperty({ example: 'Africa/Cairo' }) timeZone: string;
}

export class AirlineCabinDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: CabinClass }) cabinClass: CabinClass;
  @ApiProperty() totalSeats: number;
  @ApiProperty() bookedSeats: number;
  @ApiProperty({ description: 'Seats in 10-minute payment holds.' })
  heldSeats: number;
  @ApiProperty() remainingSeats: number;
  @ApiProperty() priceMinorUnits: number;
  @ApiProperty() freeBagCount: number;
  @ApiProperty() maxBagWeightKg: number;
}

export class AirlineFlightDto {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'NA201' }) flightNumber: string;
  @ApiProperty({ enum: FlightStatus }) status: FlightStatus;
  @ApiProperty({ type: AirlineFlightAirportDto })
  departureAirport: AirlineFlightAirportDto;
  @ApiProperty({ type: AirlineFlightAirportDto })
  arrivalAirport: AirlineFlightAirportDto;
  @ApiProperty({ example: '2027-06-15T10:30' }) departureLocalDateTime: string;
  @ApiProperty({ example: '2027-06-15T14:30' }) arrivalLocalDateTime: string;
  @ApiProperty() departureAt: Date;
  @ApiProperty() arrivalAt: Date;
  @ApiProperty({
    description: 'Any seat booked or held: airports are then locked.',
  })
  hasBookings: boolean;
  @ApiProperty({ type: [AirlineCabinDto] }) cabins: AirlineCabinDto[];
}

export class AirlineFlightListDto extends PageInfoDto {
  @ApiProperty({ type: [AirlineFlightDto] }) items: AirlineFlightDto[];
}
