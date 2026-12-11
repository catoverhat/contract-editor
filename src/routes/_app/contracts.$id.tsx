import { createFileRoute, notFound } from "@tanstack/react-router";
import { ContractView } from "@/components/contract-view";
import {
  ApiError,
  getContract,
  listContracts,
  listVersions,
} from "@/mock-api/api";

export const Route = createFileRoute("/_app/contracts/$id")({
  loader: async ({ params }) => {
    try {
      const [contract, versions, all] = await Promise.all([
        getContract(params.id),
        listVersions(params.id),
        listContracts(),
      ]);
      const projects = [...new Set(all.flatMap((c) => c.projects))].sort(
        (a, b) => a.localeCompare(b),
      );
      return { contract, versions, projects };
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) throw notFound();
      throw e;
    }
  },
  component: ContractPage,
});

function ContractPage() {
  const { contract, versions, projects } = Route.useLoaderData();
  const { user } = Route.useRouteContext();
  return (
    // key: a different contract gets a fresh editor and fresh tab state
    <ContractView
      key={contract._id}
      contract={contract}
      versions={versions}
      projects={projects}
      user={user}
    />
  );
}
