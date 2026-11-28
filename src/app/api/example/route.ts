// Manual example from the contract package. It is NOT an AI execution: executed:false, always labelled in UI.
import { contractJson } from "@/server/contract";

export async function GET() {
  return Response.json({
    run_id: "example",
    executed: false,
    status: "example_not_executed",
    input: contractJson("09_example_input.json"),
    E: contractJson("07_example_E_NOT_EXECUTED.json"),
    D: contractJson("08_example_D_NOT_EXECUTED.json"),
    lp_snapshot: contractJson("15_expected_memory_NOT_EXECUTED.json"),
    events: [],
    gate_results: {},
    review: { status: "pending_review", versions: [], readback: null },
  });
}
