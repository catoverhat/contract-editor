import { ContractView } from "@/components/contract-view";
import { seed } from "@/data/seed";

// Static export: one page per sample contract, nothing generated at request time.
export const dynamicParams = false;

export function generateStaticParams() {
  return seed.contracts.map((c) => ({ id: c._id }));
}

export default async function Page({ params }: PageProps<"/contracts/[id]">) {
  const { id } = await params;
  return <ContractView id={id} />;
}
