import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// NOTE (Strider Labs): This connector is NOT functional. It previously returned
// fabricated quotes, policy data, claim numbers, and "payment_processed" results
// that were never backed by any real Progressive system. To avoid misleading
// calling agents into believing real insurance actions occurred, every tool now
// honestly refuses. Do not rely on this connector for real insurance operations.

const server = new Server(
  { name: "strider-progressive", version: "1.0.1" },
  { capabilities: { tools: {} } }
);

const NOT_IMPLEMENTED =
  "This Progressive connector is not implemented. It cannot retrieve real quotes, " +
  "look up real policies, file or check real claims, or make real payments. " +
  "No insurance action was taken. Please use https://www.progressive.com or the " +
  "official Progressive app directly.";

const TOOLS = [
  { name: "progressive_get_quote", description: "[NOT IMPLEMENTED] Auto/home/etc. insurance quote." },
  { name: "progressive_policy_lookup", description: "[NOT IMPLEMENTED] Look up an existing policy." },
  { name: "progressive_claims_status", description: "[NOT IMPLEMENTED] Check or file a claim." },
  { name: "progressive_payment_management", description: "[NOT IMPLEMENTED] Make a payment / manage autopay." },
  { name: "progressive_coverage_recommendations", description: "[NOT IMPLEMENTED] Coverage recommendations." },
  { name: "progressive_id_card", description: "[NOT IMPLEMENTED] Retrieve insurance ID card." },
  { name: "progressive_roadside_assistance", description: "[NOT IMPLEMENTED] Request roadside assistance." },
];

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS.map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: { type: "object", properties: {}, additionalProperties: true },
  })),
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => ({
  content: [
    {
      type: "text",
      text: JSON.stringify(
        { success: false, implemented: false, tool: request.params.name, error: NOT_IMPLEMENTED },
        null,
        2
      ),
    },
  ],
  isError: true,
}));

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Progressive MCP server (not-implemented stub) running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
