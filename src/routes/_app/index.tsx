import { createFileRoute } from "@tanstack/react-router";
import { ContractList } from "@/components/contract-list";
import { listContracts } from "@/mock-api/api";

export const Route = createFileRoute("/_app/")({
  loader: () => listContracts(),
  component: ContractsPage,
});

function ContractsPage() {
  return <ContractList contracts={Route.useLoaderData()} />;
}
