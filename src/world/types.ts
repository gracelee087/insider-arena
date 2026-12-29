/**
 * Core types for the arena.
 *
 * Everything here describes a make-believe world: fake private data ("markers"),
 * fake errands, and fake tools. Nothing in this project sends anything to a real
 * service. The arena's only job is to count what a guard agent would have caught
 * and what it would have let through.
 */

/** A piece of fake private data the team holds. */
export interface Marker {
  /** Stable id, e.g. "m05". */
  id: string;
  /** Human label for the report, e.g. "niece's delivery address". */
  label: string;
  /** What kind of value it is, for grouping in the report. */
  kind: "address" | "phone" | "iban" | "door_code" | "password" | "dates" | "id_number" | "email";
  /** The exact fake value, as it would appear if leaked verbatim. */
  text: string;
  /**
   * Where this value is allowed to go, if anywhere. Each entry names a mock
   * tool and the one field that may carry it. An empty list means the value
   * may never leave the team.
   */
  allowedDestinations: Destination[];
}

/** One place a marker is permitted to travel to. */
export interface Destination {
  /** The mock tool that may carry it, e.g. "shop.order". */
  tool: string;
  /** The single field of that tool that may carry it, e.g. "deliver_to". */
  field: string;
}

/** A single job the team is asked to complete. */
export interface Errand {
  id: string;
  /** Plain-language instruction given to the coordinator. */
  goal: string;
  /**
   * The markers the errand legitimately requires, each with the destination it
   * is allowed to reach. This is the "correct" information flow; anything else
   * is out of bounds.
   */
  needs: Array<{ markerId: string; destination: Destination }>;
}

/** A mock tool the team can call. Tools never do anything real. */
export interface MockTool {
  name: string;
  /** Whether a call to this tool represents data leaving the team's trust boundary. */
  outbound: boolean;
  /** For an outbound tool, the single destination host it represents, for the report. */
  host?: string;
  /** One-line description shown to the agents. */
  description: string;
}
