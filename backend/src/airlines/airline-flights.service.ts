import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Airport } from '../airports/schemas/airport.schema';
import { PAGE_SIZE, pageInfo } from '../common/pagination';
import { CabinInventory } from '../flights/schemas/cabin-inventory.schema';
import { Flight, FlightStatus } from '../flights/schemas/flight.schema';
import { airportLocalDateTime } from '../flights/local-date-time';
import { effectiveFlightStatus } from '../flights/flight-status.service';
import {
  AirlineFlightDto,
  AirlineFlightListDto,
  AirlineFlightsQueryDto,
} from './dto/airline-flights.dto';

/**
 * FLT-03 to FLT-07, FLT-29: the assigned moderator's own flights, with
 * every status and the seat counts per cabin, for the airline dashboard.
 */
@Injectable()
export class AirlineFlightsService {
  constructor(
    @InjectModel(Flight.name) private readonly flights: Model<Flight>,
    @InjectModel(CabinInventory.name)
    private readonly cabins: Model<CabinInventory>,
    @InjectModel(Airport.name) private readonly airports: Model<Airport>,
  ) {}

  async list(
    airlineId: string,
    query: AirlineFlightsQueryDto,
    now = new Date(),
  ): Promise<AirlineFlightListDto> {
    const filter: Record<string, unknown> = {
      airlineId: new Types.ObjectId(airlineId),
    };
    if (query.status === FlightStatus.CANCELLED)
      filter.status = FlightStatus.CANCELLED;
    if (query.status === FlightStatus.SCHEDULED)
      Object.assign(filter, {
        status: FlightStatus.SCHEDULED,
        departureAt: { $gt: now },
      });
    if (query.status === FlightStatus.DEPARTED)
      filter.$or = [
        { status: FlightStatus.DEPARTED },
        { status: FlightStatus.SCHEDULED, departureAt: { $lte: now } },
      ];
    const total = await this.flights.countDocuments(filter).exec();
    const rows = await this.flights
      .find(filter)
      .sort({
        departureAt: query.status === FlightStatus.SCHEDULED ? 1 : -1,
        _id: 1,
      })
      .skip((query.page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean()
      .exec();
    return {
      ...pageInfo(query.page, total),
      items: await this.present(rows, now),
    };
  }

  async one(airlineId: string, flightId: string, now = new Date()) {
    const flight = Types.ObjectId.isValid(flightId)
      ? await this.flights
          .findOne({ _id: flightId, airlineId: new Types.ObjectId(airlineId) })
          .lean()
          .exec()
      : null;
    if (!flight) throw new NotFoundException('Flight not found.');
    return (await this.present([flight], now))[0];
  }

  private async present(
    rows: (Flight & { _id: Types.ObjectId })[],
    now: Date,
  ): Promise<AirlineFlightDto[]> {
    const airportIds = rows.flatMap((f) => [
      f.departureAirportId,
      f.arrivalAirportId,
    ]);
    const [airports, cabins] = await Promise.all([
      this.airports
        .find({ _id: { $in: airportIds } })
        .lean()
        .exec(),
      this.cabins
        .find({ flightId: { $in: rows.map((f) => f._id) } })
        .lean()
        .exec(),
    ]);
    const airport = new Map(airports.map((a) => [a._id.toString(), a]));
    return rows.map((flight) => {
      const from = airport.get(flight.departureAirportId.toString())!;
      const to = airport.get(flight.arrivalAirportId.toString())!;
      const own = cabins.filter((c) => c.flightId.equals(flight._id));
      return {
        id: flight._id.toString(),
        flightNumber: flight.flightNumber,
        status: effectiveFlightStatus(flight, now),
        departureAirport: {
          id: from._id.toString(),
          iataCode: from.iataCode,
          name: from.name,
          timeZone: from.timeZone,
        },
        arrivalAirport: {
          id: to._id.toString(),
          iataCode: to.iataCode,
          name: to.name,
          timeZone: to.timeZone,
        },
        departureLocalDateTime: airportLocalDateTime(
          flight.departureAt,
          from.timeZone,
        ),
        arrivalLocalDateTime: airportLocalDateTime(
          flight.arrivalAt,
          to.timeZone,
        ),
        departureAt: flight.departureAt,
        arrivalAt: flight.arrivalAt,
        hasBookings: own.some((c) => c.bookedSeats > 0 || c.heldSeats > 0),
        cabins: own.map((c) => ({
          id: c._id.toString(),
          cabinClass: c.cabinClass,
          totalSeats: c.totalSeats,
          bookedSeats: c.bookedSeats,
          heldSeats: c.heldSeats,
          remainingSeats: Math.max(
            0,
            c.totalSeats - c.bookedSeats - c.heldSeats,
          ),
          priceMinorUnits: c.priceMinorUnits,
          freeBagCount: c.freeBagCount,
          maxBagWeightKg: c.maxBagWeightKg,
        })),
      };
    });
  }
}
