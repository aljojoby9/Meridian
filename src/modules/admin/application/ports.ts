import type { ShowFormat } from "@/modules/catalog/domain/show-format";
import type { ScheduledShow } from "../domain/scheduling";

/** Reads and writes for show scheduling. */
export interface ShowScheduler {
  /** The hall's name and its cinema's IANA timezone, or `null`. */
  findHall(hallId: string): Promise<{ name: string; timeZone: string } | null>;
  findMovie(movieId: string): Promise<{ durationMin: number } | null>;
  /** The hall's shows starting between `from` and `to`, with their runtimes. */
  showsInHall(hallId: string, from: Date, to: Date): Promise<ScheduledShow[]>;
  /** The hall's seats that can be sold. */
  activeSeats(hallId: string): Promise<Array<{ id: string; priceModifier: number }>>;
  /** Create the show and its AVAILABLE seat inventory in one transaction. */
  createShow(
    show: { movieId: string; hallId: string; startsAt: Date; format: ShowFormat; basePrice: number },
    inventory: Array<{ seatId: string; price: number }>,
  ): Promise<{ id: string }>;
}

export interface DashboardStats {
  cinemas: number;
  halls: number;
  /** Shows from the last 24 hours onward. */
  shows: number;
  bookings: number;
  bookedSeats: number;
}

export interface HallOverview {
  id: string;
  name: string;
  cinemaName: string;
  rows: number;
  seatsPerRow: number;
  firstRowDistanceM: number;
  hallDepthM: number;
  screenWidthM: number;
  screenHeightM: number;
  seatCount: number;
  showCount: number;
}

export interface AdminShowsData {
  shows: Array<{ id: string; startsAt: Date; format: string; basePrice: number; currency: string; movieTitle: string; cinemaName: string; hallName: string; timeZone: string; bookingCount: number }>;
  movies: Array<{ id: string; title: string }>;
  halls: Array<{ id: string; name: string; cinemaName: string; timeZone: string }>;
}

export interface BookingsAndOccupancy {
  bookings: Array<{ id: string; createdAt: Date; userEmail: string; movieTitle: string; showStartsAt: Date; timeZone: string; seatLabels: string[]; totalAmount: number; currency: string; status: string }>;
  occupancy: Array<{ id: string; startsAt: Date; movieTitle: string; hallName: string; timeZone: string; totalSeats: number; booked: number; held: number }>;
}

/** Read models for the operator console. */
export interface AdminQueries {
  dashboardStats(): Promise<DashboardStats>;
  halls(): Promise<HallOverview[]>;
  /** The 50 latest shows plus the movie and hall options for the create form. */
  showsData(): Promise<AdminShowsData>;
  /** The 100 latest bookings and occupancy for up to 30 shows from the last day on. */
  bookingsAndOccupancy(): Promise<BookingsAndOccupancy>;
}
