import { z } from "zod";
/** Calendar dates accepted consistently by JavaScript, IndexedDB and PostgreSQL. */
export const calendarDate = z.iso.date().refine((day) => day >= "0001-01-01", "Enter a year from 0001 onward.");
