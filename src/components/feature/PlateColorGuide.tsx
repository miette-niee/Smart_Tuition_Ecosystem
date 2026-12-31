interface PlateColorRow {
  scheme: string;
  purpose: string;
  trait: string;
}

const PLATE_COLOURS: PlateColorRow[] = [
  {
    scheme: "White text on black",
    purpose: "Private & standard commercial vehicles",
    trait: "The most common plate — everyday cars, motorcycles, and company vehicles.",
  },
  {
    scheme: "Black text on white",
    purpose: "Taxis, limousines & rental cars",
    trait: "Public transport and hire vehicles, often carrying an \"H\" or \"HH\" prefix.",
  },
  {
    scheme: "White text on red",
    purpose: "Diplomatic corps",
    trait: "Reserved for foreign embassies and accredited diplomats.",
  },
  {
    scheme: "Black text on yellow",
    purpose: "Trade & dealer plates",
    trait: "Temporary plates used by dealerships to move unregistered or unsold vehicles.",
  },
  {
    scheme: "White text on green",
    purpose: "Government vehicles",
    trait: "Federal and state government-owned vehicles.",
  },
];

interface StatePrefixRow {
  prefix: string;
  state: string;
}

const STATE_PREFIXES: StatePrefixRow[] = [
  { prefix: "A", state: "Perak" },
  { prefix: "B", state: "Selangor" },
  { prefix: "C", state: "Pahang" },
  { prefix: "D", state: "Kelantan" },
  { prefix: "F", state: "Putrajaya" },
  { prefix: "J", state: "Johor" },
  { prefix: "K", state: "Kedah" },
  { prefix: "M", state: "Malacca" },
  { prefix: "N", state: "Negeri Sembilan" },
  { prefix: "P", state: "Penang" },
  { prefix: "Q", state: "Sarawak" },
  { prefix: "R", state: "Perlis" },
  { prefix: "SA / SB / SD / SE / SG", state: "Sabah" },
  { prefix: "T", state: "Terengganu" },
  { prefix: "V, W, VB, VC, VW...", state: "Kuala Lumpur" },
];

function GuideRow({ left, right, detail }: { left: string; right: string; detail: string }) {
  return (
    <div className="grid grid-cols-1 gap-1 border-b border-border p-3 outline outline-transparent transition-[outline-color] -outline-offset-1 last:border-b-0 hover:outline-secondary sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)] sm:items-center sm:gap-4">
      <p className="text-sm font-semibold text-primary">{left}</p>
      <p className="text-sm font-medium text-primary">{right}</p>
      {detail && <p className="text-xs leading-relaxed text-secondary">{detail}</p>}
    </div>
  );
}

export function PlateColorGuide() {
  return (
    <div className="flex flex-col gap-6">
      <div className="overflow-hidden rounded-lg border border-border">
        <div className="hidden border-b border-border bg-surface px-3 py-2 text-xs font-semibold text-secondary sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)] sm:gap-4">
          <span>Plate colour scheme</span>
          <span>Intended vehicle purpose</span>
          <span>Key identification trait</span>
        </div>
        {PLATE_COLOURS.map((row) => (
          <GuideRow key={row.scheme} left={row.scheme} right={row.purpose} detail={row.trait} />
        ))}
      </div>

      <div className="overflow-hidden rounded-lg border border-border">
        <div className="hidden border-b border-border bg-surface px-3 py-2 text-xs font-semibold text-secondary sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)] sm:gap-4">
          <span>Prefix letter</span>
          <span>State</span>
          <span></span>
        </div>
        {STATE_PREFIXES.map((row) => (
          <GuideRow key={row.prefix} left={row.prefix} right={row.state} detail="" />
        ))}
      </div>
    </div>
  );
}
