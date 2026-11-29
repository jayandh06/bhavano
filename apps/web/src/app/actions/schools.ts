"use server";

import type { SchoolListsDto } from "@bhavano/types/assignedSchools";
import { fetchSchoolsByLocation } from "@/lib/bff";

/** The school district at the posting form's map pin and that district's schools. `null` means the lookup could not be made: the
 * form keeps its typed boxes and posting never waits for it. */
export async function lookupSchoolsAction(lat: number, lng: number): Promise<SchoolListsDto | null> {
  try {
    return await fetchSchoolsByLocation(lat, lng);
  } catch {
    return null;
  }
}
