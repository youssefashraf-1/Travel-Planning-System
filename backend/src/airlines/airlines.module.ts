import { Airport, AirportSchema } from '../airports/schemas/airport.schema';
import {
  CabinInventory,
  CabinInventorySchema,
} from '../flights/schemas/cabin-inventory.schema';
import { Flight, FlightSchema } from '../flights/schemas/flight.schema';
import { AirlineFlightsService } from './airline-flights.service';
import { ImageUploadsService } from '../common/uploads/image-uploads.service';
import { ProviderMediaService } from '../common/uploads/provider-media.service';
import { AuthModule } from '../auth/auth.module';
import { AirlinesController } from './airlines.controller';
import { AirlinesService } from './airlines.service';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Airline, AirlineSchema } from './schemas/airline.schema';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: Airline.name, schema: AirlineSchema },
      { name: Flight.name, schema: FlightSchema },
      { name: CabinInventory.name, schema: CabinInventorySchema },
      { name: Airport.name, schema: AirportSchema },
    ]),
  ],
  controllers: [AirlinesController],
  providers: [
    AirlinesService,
    AirlineFlightsService,
    ImageUploadsService,
    ProviderMediaService,
  ],
  exports: [AirlinesService],
})
export class AirlinesModule {}
