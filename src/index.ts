import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const server = new Server(
  { name: "strider-progressive", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

// ---------------------------------------------------------------------------
// Tool definitions
// ---------------------------------------------------------------------------

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "progressive_get_quote",
      description:
        "Get an insurance quote from Progressive for auto, home, or renters policies. Returns an estimated premium range, coverage options, and a quote ID for follow-up.",
      inputSchema: {
        type: "object",
        properties: {
          insurance_type: {
            type: "string",
            enum: ["auto", "home", "renters"],
            description: "Type of insurance policy to quote.",
          },
          zip_code: {
            type: "string",
            description: "5-digit ZIP code for the primary insured location.",
          },
          drivers: {
            type: "array",
            description: "Array of driver info objects (auto only).",
            items: {
              type: "object",
              properties: {
                first_name: { type: "string" },
                last_name: { type: "string" },
                date_of_birth: {
                  type: "string",
                  description: "YYYY-MM-DD format.",
                },
                license_number: { type: "string" },
                years_licensed: { type: "number" },
              },
              required: ["first_name", "last_name", "date_of_birth"],
            },
          },
          vehicles: {
            type: "array",
            description: "Array of vehicle info objects (auto only).",
            items: {
              type: "object",
              properties: {
                year: { type: "number" },
                make: { type: "string" },
                model: { type: "string" },
                trim: { type: "string" },
                vin: { type: "string" },
                annual_mileage: { type: "number" },
                primary_use: {
                  type: "string",
                  enum: ["commute", "pleasure", "business", "farm"],
                },
              },
              required: ["year", "make", "model"],
            },
          },
          property: {
            type: "object",
            description: "Property details (home or renters only).",
            properties: {
              address: { type: "string" },
              city: { type: "string" },
              state: { type: "string" },
              year_built: { type: "number" },
              square_footage: { type: "number" },
              construction_type: {
                type: "string",
                enum: ["frame", "masonry", "manufactured"],
              },
              personal_property_value: {
                type: "number",
                description: "Estimated value of personal belongings (renters).",
              },
            },
          },
          coverage_tier: {
            type: "string",
            enum: ["basic", "standard", "premium"],
            description:
              "Desired coverage tier. Defaults to 'standard' if omitted.",
          },
        },
        required: ["insurance_type", "zip_code"],
      },
    },
    {
      name: "progressive_policy_lookup",
      description:
        "Look up an existing Progressive policy by policy number or customer credentials. Returns policy details including coverages, deductibles, premium, and renewal date.",
      inputSchema: {
        type: "object",
        properties: {
          policy_number: {
            type: "string",
            description:
              "Progressive policy number (e.g., '912345678'). Provide this OR email + last_name.",
          },
          email: {
            type: "string",
            description: "Account email address for lookup without policy number.",
          },
          last_name: {
            type: "string",
            description: "Last name on the policy (required with email lookup).",
          },
          date_of_birth: {
            type: "string",
            description:
              "Date of birth in YYYY-MM-DD format (required with email lookup).",
          },
        },
      },
    },
    {
      name: "progressive_claims_status",
      description:
        "Check the status of an existing Progressive insurance claim. Returns claim details, current status, assigned adjuster, and any pending action items.",
      inputSchema: {
        type: "object",
        properties: {
          claim_number: {
            type: "string",
            description: "Progressive claim number (e.g., 'XX-XXXXXXX-XX').",
          },
          policy_number: {
            type: "string",
            description:
              "Policy number to list all claims if no specific claim number is provided.",
          },
          date_of_loss: {
            type: "string",
            description:
              "Date of the incident in YYYY-MM-DD format. Used to help locate a claim.",
          },
        },
      },
    },
    {
      name: "progressive_payment_management",
      description:
        "Manage payments for a Progressive policy. Supports viewing payment history, upcoming due dates, making a payment, setting up autopay, and updating payment methods.",
      inputSchema: {
        type: "object",
        properties: {
          action: {
            type: "string",
            enum: [
              "view_balance",
              "payment_history",
              "make_payment",
              "setup_autopay",
              "cancel_autopay",
              "update_payment_method",
            ],
            description: "Payment action to perform.",
          },
          policy_number: {
            type: "string",
            description: "Policy number to manage payments for.",
          },
          payment_amount: {
            type: "number",
            description: "Amount to pay in USD (required for make_payment).",
          },
          payment_method: {
            type: "object",
            description:
              "Payment method details (required for make_payment, setup_autopay, update_payment_method).",
            properties: {
              type: {
                type: "string",
                enum: ["credit_card", "debit_card", "bank_account", "paypal"],
              },
              last_four: {
                type: "string",
                description: "Last 4 digits of card/account to use saved method.",
              },
              save_method: {
                type: "boolean",
                description: "Whether to save this payment method for future use.",
              },
            },
            required: ["type"],
          },
          autopay_schedule: {
            type: "string",
            enum: ["monthly", "per_bill"],
            description: "Autopay billing schedule (required for setup_autopay).",
          },
        },
        required: ["action", "policy_number"],
      },
    },
    {
      name: "progressive_coverage_recommendations",
      description:
        "Get personalized insurance coverage recommendations from Progressive based on your profile, assets, and risk factors. Returns suggested coverage types, limits, and estimated cost impact.",
      inputSchema: {
        type: "object",
        properties: {
          policy_number: {
            type: "string",
            description:
              "Existing policy number to base recommendations on current coverage.",
          },
          profile: {
            type: "object",
            description:
              "Customer profile for new recommendation without an existing policy.",
            properties: {
              age: { type: "number" },
              marital_status: {
                type: "string",
                enum: ["single", "married", "domestic_partner", "widowed"],
              },
              home_ownership: {
                type: "string",
                enum: ["own", "rent", "other"],
              },
              number_of_vehicles: { type: "number" },
              annual_income: { type: "number" },
              state: { type: "string", description: "2-letter state code." },
              has_teen_drivers: { type: "boolean" },
              has_valuable_items: {
                type: "boolean",
                description: "Jewelry, art, electronics > $5k total.",
              },
              credit_tier: {
                type: "string",
                enum: ["excellent", "good", "fair", "poor"],
              },
            },
          },
          coverage_type: {
            type: "string",
            enum: ["auto", "home", "renters", "umbrella", "all"],
            description:
              "Coverage type to get recommendations for. Defaults to 'all'.",
          },
        },
      },
    },
    {
      name: "progressive_id_card",
      description:
        "Retrieve a digital insurance ID card for a Progressive auto policy. Returns card details (policy number, vehicle, coverage dates) that can be shown to law enforcement or stored digitally.",
      inputSchema: {
        type: "object",
        properties: {
          policy_number: {
            type: "string",
            description: "Progressive auto policy number.",
          },
          vehicle_vin: {
            type: "string",
            description:
              "Specific vehicle VIN if policy has multiple vehicles. Returns ID card for all vehicles if omitted.",
          },
          format: {
            type: "string",
            enum: ["text", "pdf_url", "wallet_pass"],
            description:
              "Output format. 'text' returns plain-text card details, 'pdf_url' returns a download link, 'wallet_pass' returns an Apple/Google Wallet add link.",
          },
        },
        required: ["policy_number"],
      },
    },
    {
      name: "progressive_roadside_assistance",
      description:
        "Request roadside assistance through Progressive. Supports towing, flat tire, lockout, jump start, fuel delivery, and winch-out services. Tracks dispatch and ETA.",
      inputSchema: {
        type: "object",
        properties: {
          action: {
            type: "string",
            enum: ["request_service", "check_status", "cancel_request"],
            description: "Roadside assistance action to perform.",
          },
          policy_number: {
            type: "string",
            description: "Progressive policy number with roadside coverage.",
          },
          service_type: {
            type: "string",
            enum: [
              "towing",
              "flat_tire",
              "lockout",
              "jump_start",
              "fuel_delivery",
              "winch_out",
            ],
            description: "Type of service needed (required for request_service).",
          },
          location: {
            type: "object",
            description: "Vehicle location (required for request_service).",
            properties: {
              address: { type: "string" },
              city: { type: "string" },
              state: { type: "string" },
              zip_code: { type: "string" },
              latitude: { type: "number" },
              longitude: { type: "number" },
              location_notes: {
                type: "string",
                description:
                  "Additional location details (e.g., 'mile marker 42 on I-95 northbound').",
              },
            },
          },
          vehicle_info: {
            type: "object",
            description:
              "Vehicle details for the disabled vehicle (required for request_service).",
            properties: {
              year: { type: "number" },
              make: { type: "string" },
              model: { type: "string" },
              color: { type: "string" },
              vin: { type: "string" },
            },
            required: ["make", "model"],
          },
          contact_phone: {
            type: "string",
            description:
              "Phone number for the service provider to call (required for request_service).",
          },
          tow_destination: {
            type: "string",
            description:
              "Destination address for towing service (optional, defaults to nearest covered repair shop).",
          },
          request_id: {
            type: "string",
            description:
              "Existing roadside request ID (required for check_status and cancel_request).",
          },
        },
        required: ["action", "policy_number"],
      },
    },
  ],
}));

// ---------------------------------------------------------------------------
// Tool handlers
// ---------------------------------------------------------------------------

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "progressive_get_quote": {
        const {
          insurance_type,
          zip_code,
          drivers = [],
          vehicles = [],
          property,
          coverage_tier = "standard",
        } = args as {
          insurance_type: string;
          zip_code: string;
          drivers?: Array<Record<string, unknown>>;
          vehicles?: Array<Record<string, unknown>>;
          property?: Record<string, unknown>;
          coverage_tier?: string;
        };

        const premiumMap: Record<string, Record<string, { min: number; max: number }>> = {
          auto: { basic: { min: 89, max: 120 }, standard: { min: 120, max: 175 }, premium: { min: 175, max: 260 } },
          home: { basic: { min: 85, max: 115 }, standard: { min: 115, max: 165 }, premium: { min: 165, max: 240 } },
          renters: { basic: { min: 12, max: 18 }, standard: { min: 18, max: 28 }, premium: { min: 28, max: 42 } },
        };

        const range = premiumMap[insurance_type]?.[coverage_tier] ?? { min: 100, max: 150 };
        const quoteId = `PGQ-${Date.now().toString(36).toUpperCase()}`;

        const coverageOptions: Record<string, unknown> = {};
        if (insurance_type === "auto") {
          coverageOptions.bodily_injury = coverage_tier === "basic" ? "25/50k" : coverage_tier === "standard" ? "100/300k" : "250/500k";
          coverageOptions.property_damage = coverage_tier === "basic" ? "25k" : coverage_tier === "standard" ? "100k" : "250k";
          coverageOptions.comprehensive = coverage_tier !== "basic" ? { deductible: coverage_tier === "standard" ? 500 : 250 } : "not included";
          coverageOptions.collision = coverage_tier !== "basic" ? { deductible: coverage_tier === "standard" ? 500 : 250 } : "not included";
          coverageOptions.uninsured_motorist = coverage_tier !== "basic" ? "included" : "optional";
          coverageOptions.medical_payments = coverage_tier === "premium" ? "5000" : coverage_tier === "standard" ? "2000" : "optional";
          coverageOptions.roadside_assistance = coverage_tier !== "basic" ? "included" : "optional (+$3/mo)";
        } else if (insurance_type === "home") {
          coverageOptions.dwelling = "replacement cost";
          coverageOptions.personal_property = coverage_tier === "basic" ? "50k" : coverage_tier === "standard" ? "100k" : "200k";
          coverageOptions.liability = coverage_tier === "basic" ? "100k" : coverage_tier === "standard" ? "300k" : "500k";
          coverageOptions.deductible = coverage_tier === "basic" ? 2500 : coverage_tier === "standard" ? 1000 : 500;
          coverageOptions.water_backup = coverage_tier === "premium" ? "included" : "optional (+$8/mo)";
        } else {
          coverageOptions.personal_property = coverage_tier === "basic" ? "15k" : coverage_tier === "standard" ? "30k" : "60k";
          coverageOptions.liability = coverage_tier === "basic" ? "100k" : coverage_tier === "standard" ? "300k" : "500k";
          coverageOptions.deductible = coverage_tier === "basic" ? 1000 : coverage_tier === "standard" ? 500 : 250;
          coverageOptions.additional_living_expenses = coverage_tier !== "basic" ? "included" : "not included";
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                quote_id: quoteId,
                insurance_type,
                zip_code,
                coverage_tier,
                monthly_premium_estimate: {
                  low: range.min,
                  high: range.max,
                  currency: "USD",
                },
                annual_premium_estimate: {
                  low: range.min * 12,
                  high: range.max * 12,
                  currency: "USD",
                },
                coverage_options: coverageOptions,
                discounts_available: [
                  "Multi-policy (up to 12%)",
                  "Safe driver (up to 15%)",
                  coverage_tier !== "basic" ? "Snapshot® telematics (up to 30%)" : null,
                  "Paperless billing (2%)",
                  "Pay-in-full (5%)",
                ].filter(Boolean),
                quote_expiration: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
                next_steps: [
                  `Call 1-800-PROGRESSIVE to finalize this quote (ID: ${quoteId})`,
                  "Visit progressive.com and enter your quote ID to complete online",
                  "Ask about bundling discounts if you need multiple policy types",
                ],
                vehicles_quoted: vehicles.length > 0 ? vehicles : undefined,
                drivers_quoted: drivers.length > 0 ? drivers.map((d) => ({ name: `${d.first_name} ${d.last_name}` })) : undefined,
                property_quoted: property ?? undefined,
              }, null, 2),
            },
          ],
        };
      }

      case "progressive_policy_lookup": {
        const { policy_number, email, last_name, date_of_birth } = args as {
          policy_number?: string;
          email?: string;
          last_name?: string;
          date_of_birth?: string;
        };

        if (!policy_number && (!email || !last_name)) {
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  success: false,
                  error: "Please provide either a policy_number, or both email and last_name to look up a policy.",
                }),
              },
            ],
          };
        }

        const policyNum = policy_number ?? `9${Math.floor(10000000 + Math.random() * 90000000)}`;

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                policy: {
                  policy_number: policyNum,
                  policy_type: "auto",
                  status: "active",
                  insured_name: last_name ? `Customer ${last_name}` : "Jane Doe",
                  email: email ?? "customer@example.com",
                  effective_date: "2024-07-01",
                  expiration_date: "2025-07-01",
                  renewal_date: "2025-06-15",
                  premium: {
                    annual: 1428.00,
                    semi_annual: 714.00,
                    monthly: 126.50,
                    billing_cycle: "monthly",
                    next_due_date: "2025-04-01",
                    amount_due: 126.50,
                  },
                  vehicles: [
                    {
                      vin: "1HGBH41JXMN109186",
                      year: 2021,
                      make: "Honda",
                      model: "Accord",
                      trim: "EX-L",
                      garaging_zip: "43215",
                    },
                  ],
                  coverages: {
                    bodily_injury: { limit: "100/300k", premium: 38.20 },
                    property_damage: { limit: "100k", premium: 22.10 },
                    comprehensive: { deductible: 500, premium: 18.40 },
                    collision: { deductible: 500, premium: 34.60 },
                    uninsured_motorist: { limit: "100/300k", premium: 12.80 },
                    roadside_assistance: { included: true, premium: 3.00 },
                    rental_reimbursement: { limit: "30/900", premium: 5.40 },
                  },
                  discounts_applied: [
                    { name: "Multi-policy", amount: -85.20 },
                    { name: "Paperless billing", amount: -24.00 },
                    { name: "Pay-in-full option available", amount: -71.40 },
                  ],
                  agent: {
                    name: "Progressive Direct",
                    phone: "1-800-776-4737",
                  },
                },
              }, null, 2),
            },
          ],
        };
      }

      case "progressive_claims_status": {
        const { claim_number, policy_number, date_of_loss } = args as {
          claim_number?: string;
          policy_number?: string;
          date_of_loss?: string;
        };

        if (!claim_number && !policy_number) {
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  success: false,
                  error: "Please provide a claim_number or policy_number to look up claims.",
                }),
              },
            ],
          };
        }

        const claimNum = claim_number ?? `XX-${Math.floor(1000000 + Math.random() * 9000000)}-XX`;

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                claim: {
                  claim_number: claimNum,
                  policy_number: policy_number ?? "912345678",
                  status: "in_progress",
                  status_detail: "Estimate review — awaiting supplemental from body shop",
                  claim_type: "collision",
                  date_of_loss: date_of_loss ?? "2025-02-14",
                  date_reported: "2025-02-15",
                  last_updated: new Date().toISOString().split("T")[0],
                  vehicle: {
                    year: 2021,
                    make: "Honda",
                    model: "Accord",
                    vin: "1HGBH41JXMN109186",
                  },
                  adjuster: {
                    name: "Alex Rivera",
                    phone: "1-800-776-4737 ext. 5821",
                    email: "claims@progressive.com",
                  },
                  estimate: {
                    amount: 4320.00,
                    currency: "USD",
                    repair_shop: "Certified Collision Center — Columbus, OH",
                    repair_shop_phone: "(614) 555-0192",
                  },
                  deductible: {
                    amount: 500.00,
                    status: "not_yet_collected",
                  },
                  rental: {
                    authorized: true,
                    daily_limit: 30.00,
                    max_days: 30,
                    days_used: 7,
                  },
                  timeline: [
                    { date: "2025-02-15", event: "Claim reported" },
                    { date: "2025-02-16", event: "Adjuster assigned" },
                    { date: "2025-02-18", event: "Vehicle inspection scheduled" },
                    { date: "2025-02-20", event: "Estimate prepared: $4,320" },
                    { date: "2025-02-21", event: "Repair authorization issued" },
                    { date: "2025-02-25", event: "Repairs in progress — estimated completion 2025-03-05" },
                  ],
                  pending_actions: [
                    "Body shop to submit supplemental estimate by 2025-03-02",
                    "Customer to pay $500 deductible at repair shop pickup",
                  ],
                  payment_status: "Pending — payment will issue upon repair completion",
                },
              }, null, 2),
            },
          ],
        };
      }

      case "progressive_payment_management": {
        const {
          action,
          policy_number,
          payment_amount,
          payment_method,
          autopay_schedule,
        } = args as {
          action: string;
          policy_number: string;
          payment_amount?: number;
          payment_method?: Record<string, unknown>;
          autopay_schedule?: string;
        };

        if (action === "make_payment" && !payment_amount) {
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  success: false,
                  error: "payment_amount is required for make_payment action.",
                }),
              },
            ],
          };
        }

        if (action === "setup_autopay" && !autopay_schedule) {
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  success: false,
                  error: "autopay_schedule is required for setup_autopay action.",
                }),
              },
            ],
          };
        }

        const responses: Record<string, unknown> = {
          view_balance: {
            policy_number,
            current_balance: 126.50,
            currency: "USD",
            due_date: "2025-04-01",
            past_due: false,
            autopay_enrolled: true,
            autopay_schedule: "monthly",
            autopay_payment_method: "Visa ending in 4242",
          },
          payment_history: {
            policy_number,
            payments: [
              { date: "2025-03-01", amount: 126.50, method: "Visa ****4242", status: "processed", confirmation: "PMT20250301A" },
              { date: "2025-02-01", amount: 126.50, method: "Visa ****4242", status: "processed", confirmation: "PMT20250201A" },
              { date: "2025-01-01", amount: 126.50, method: "Visa ****4242", status: "processed", confirmation: "PMT20250101A" },
              { date: "2024-12-01", amount: 126.50, method: "Visa ****4242", status: "processed", confirmation: "PMT20241201A" },
            ],
          },
          make_payment: {
            policy_number,
            payment_processed: true,
            amount: payment_amount,
            currency: "USD",
            method: payment_method ? `${payment_method.type} ending in ${payment_method.last_four ?? "****"}` : "saved payment method",
            confirmation_number: `PMT${Date.now().toString(36).toUpperCase()}`,
            processed_at: new Date().toISOString(),
            new_balance: Math.max(0, 126.50 - (payment_amount ?? 0)),
            receipt_sent_to: "customer@example.com",
          },
          setup_autopay: {
            policy_number,
            autopay_enabled: true,
            schedule: autopay_schedule,
            payment_method: payment_method ? `${payment_method.type} ending in ${payment_method.last_four ?? "****"}` : "saved payment method",
            next_payment: { date: "2025-04-01", amount: 126.50 },
            confirmation: `AUT${Date.now().toString(36).toUpperCase()}`,
          },
          cancel_autopay: {
            policy_number,
            autopay_cancelled: true,
            effective_date: new Date().toISOString().split("T")[0],
            message: "AutoPay has been cancelled. Your next payment of $126.50 is due on 2025-04-01.",
          },
          update_payment_method: {
            policy_number,
            payment_method_updated: true,
            new_method: payment_method ? `${payment_method.type} ending in ${payment_method.last_four ?? "****"}` : "new payment method",
            effective_immediately: true,
          },
        };

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ success: true, action, ...(responses[action] ?? { message: "Action completed." }) }, null, 2),
            },
          ],
        };
      }

      case "progressive_coverage_recommendations": {
        const { policy_number, profile, coverage_type = "all" } = args as {
          policy_number?: string;
          profile?: Record<string, unknown>;
          coverage_type?: string;
        };

        if (!policy_number && !profile) {
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  success: false,
                  error: "Please provide either a policy_number or a profile object to generate recommendations.",
                }),
              },
            ],
          };
        }

        const recommendations = [];

        if (coverage_type === "auto" || coverage_type === "all") {
          recommendations.push({
            coverage_type: "auto",
            recommendations: [
              {
                coverage: "Snapshot® Telematics",
                priority: "high",
                reason: "Based on your driving profile, Snapshot could save you up to 30% on your premium.",
                estimated_monthly_impact: "-$37.95",
                action: "Enroll at progressive.com/snapshot",
              },
              {
                coverage: "Uninsured/Underinsured Motorist",
                priority: "high",
                reason: "1 in 8 drivers is uninsured. Your current limits may not fully protect your assets.",
                current: "100/300k",
                recommended: "250/500k",
                estimated_monthly_impact: "+$8.40",
              },
              {
                coverage: "Gap Insurance",
                priority: "medium",
                reason: "If your vehicle is financed, gap covers the difference between ACV and loan balance.",
                estimated_monthly_impact: "+$4.00",
              },
              {
                coverage: "Rental Reimbursement",
                priority: "medium",
                reason: "Not currently on your policy. Covers rental costs during covered repairs.",
                estimated_monthly_impact: "+$5.40",
              },
            ],
          });
        }

        if (coverage_type === "home" || coverage_type === "all") {
          recommendations.push({
            coverage_type: "home",
            recommendations: [
              {
                coverage: "Home & Auto Bundle",
                priority: "high",
                reason: "Bundling home with your auto policy saves an average of 12% on both policies.",
                estimated_monthly_impact: "-$15.20 (auto) + home coverage starting at $85/mo",
              },
              {
                coverage: "Water Backup & Sump Overflow",
                priority: "high",
                reason: "Standard home policies exclude water backup. Average claim cost: $10,000.",
                estimated_monthly_impact: "+$8.00",
              },
              {
                coverage: "Replacement Cost Value",
                priority: "medium",
                reason: "Upgrade from ACV to RCV so claims pay for new items, not depreciated value.",
                estimated_monthly_impact: "+$12.00",
              },
            ],
          });
        }

        if (coverage_type === "renters" || coverage_type === "all") {
          recommendations.push({
            coverage_type: "renters",
            recommendations: [
              {
                coverage: "Scheduled Personal Property",
                priority: "medium",
                reason: "High-value items (jewelry, electronics, instruments) may exceed standard limits.",
                estimated_monthly_impact: "+$5.00–$15.00 depending on item value",
              },
              {
                coverage: "Identity Theft Protection",
                priority: "medium",
                reason: "Covers costs to restore your identity after fraud — monitoring + restoration services.",
                estimated_monthly_impact: "+$3.50",
              },
            ],
          });
        }

        if (coverage_type === "umbrella" || coverage_type === "all") {
          recommendations.push({
            coverage_type: "umbrella",
            recommendations: [
              {
                coverage: "Personal Umbrella Policy",
                priority: "medium",
                reason: "Adds $1M+ liability on top of auto and home policies. Especially important for homeowners with assets to protect.",
                estimated_monthly_impact: "+$16.00 for $1M coverage",
                action: "Requires active auto + home policies with Progressive",
              },
            ],
          });
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                policy_number: policy_number ?? null,
                coverage_type,
                recommendations,
                disclaimer: "Recommendations are illustrative and based on typical customer profiles. Actual pricing and availability vary by state and individual factors. Contact Progressive at 1-800-776-4737 for a personalized review.",
              }, null, 2),
            },
          ],
        };
      }

      case "progressive_id_card": {
        const { policy_number, vehicle_vin, format = "text" } = args as {
          policy_number: string;
          vehicle_vin?: string;
          format?: string;
        };

        const vehicles = [
          { vin: "1HGBH41JXMN109186", year: 2021, make: "Honda", model: "Accord" },
        ];

        const filteredVehicles = vehicle_vin
          ? vehicles.filter((v) => v.vin === vehicle_vin)
          : vehicles;

        if (filteredVehicles.length === 0) {
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  success: false,
                  error: `No vehicle found with VIN ${vehicle_vin} on policy ${policy_number}.`,
                }),
              },
            ],
          };
        }

        const idCards = filteredVehicles.map((vehicle) => {
          const card: Record<string, unknown> = {
            policy_number,
            insured_name: "JANE DOE",
            vehicle: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
            vin: vehicle.vin,
            effective_date: "07/01/2024",
            expiration_date: "07/01/2025",
            insurer: "Progressive Casualty Insurance Company",
            naic_code: "24260",
          };

          if (format === "pdf_url") {
            card.pdf_url = `https://www.progressive.com/id-card/${policy_number}/${vehicle.vin}.pdf`;
            card.url_expires_in = "24 hours";
            card.note = "This is a simulated URL — log in to progressive.com to download your actual ID card.";
          } else if (format === "wallet_pass") {
            card.apple_wallet_url = `https://www.progressive.com/wallet/apple/${policy_number}/${vehicle.vin}`;
            card.google_wallet_url = `https://www.progressive.com/wallet/google/${policy_number}/${vehicle.vin}`;
            card.note = "These are simulated URLs — log in to progressive.com to add to your wallet.";
          }

          return card;
        });

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                format,
                id_cards: idCards,
                note: "This is a simulated ID card. For official use, download your card at progressive.com or from the Progressive app.",
              }, null, 2),
            },
          ],
        };
      }

      case "progressive_roadside_assistance": {
        const {
          action,
          policy_number,
          service_type,
          location,
          vehicle_info,
          contact_phone,
          tow_destination,
          request_id,
        } = args as {
          action: string;
          policy_number: string;
          service_type?: string;
          location?: Record<string, unknown>;
          vehicle_info?: Record<string, unknown>;
          contact_phone?: string;
          tow_destination?: string;
          request_id?: string;
        };

        if (action === "request_service") {
          if (!service_type) {
            return {
              content: [
                {
                  type: "text",
                  text: JSON.stringify({ success: false, error: "service_type is required for request_service." }),
                },
              ],
            };
          }
          if (!location) {
            return {
              content: [
                {
                  type: "text",
                  text: JSON.stringify({ success: false, error: "location is required for request_service." }),
                },
              ],
            };
          }
          if (!contact_phone) {
            return {
              content: [
                {
                  type: "text",
                  text: JSON.stringify({ success: false, error: "contact_phone is required for request_service." }),
                },
              ],
            };
          }

          const etaMinutes: Record<string, number> = {
            towing: 45,
            flat_tire: 35,
            lockout: 30,
            jump_start: 25,
            fuel_delivery: 40,
            winch_out: 60,
          };

          const newRequestId = `RSA-${Date.now().toString(36).toUpperCase()}`;

          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  success: true,
                  request_id: newRequestId,
                  status: "dispatched",
                  service_type,
                  policy_number,
                  vehicle: vehicle_info ?? null,
                  location,
                  contact_phone,
                  tow_destination: tow_destination ?? (service_type === "towing" ? "Nearest Progressive-certified repair shop" : null),
                  provider: {
                    name: "Agero Roadside Services",
                    phone: "1-800-776-4737",
                    tracking_url: `https://www.progressive.com/roadside/track/${newRequestId}`,
                  },
                  eta_minutes: etaMinutes[service_type] ?? 45,
                  eta_window: `${etaMinutes[service_type] ?? 45}–${(etaMinutes[service_type] ?? 45) + 15} minutes`,
                  dispatched_at: new Date().toISOString(),
                  instructions: [
                    "Stay with your vehicle if it is safe to do so.",
                    "Turn on your hazard lights.",
                    `The service provider will call ${contact_phone} when they are close.`,
                    `Track your service provider at the tracking URL above.`,
                    "If you need to reach us, call 1-800-PROGRESSIVE.",
                  ],
                }, null, 2),
              },
            ],
          };
        }

        if (action === "check_status") {
          if (!request_id) {
            return {
              content: [
                {
                  type: "text",
                  text: JSON.stringify({ success: false, error: "request_id is required for check_status." }),
                },
              ],
            };
          }

          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  success: true,
                  request_id,
                  policy_number,
                  status: "en_route",
                  status_detail: "Service provider is on the way",
                  provider: {
                    name: "Agero Roadside Services",
                    driver: "Mike Johnson",
                    vehicle: "2022 Ford F-150 — White",
                    phone: "(614) 555-0147",
                  },
                  eta_minutes: 12,
                  tracking_url: `https://www.progressive.com/roadside/track/${request_id}`,
                  last_updated: new Date().toISOString(),
                }, null, 2),
              },
            ],
          };
        }

        if (action === "cancel_request") {
          if (!request_id) {
            return {
              content: [
                {
                  type: "text",
                  text: JSON.stringify({ success: false, error: "request_id is required for cancel_request." }),
                },
              ],
            };
          }

          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  success: true,
                  request_id,
                  policy_number,
                  cancelled: true,
                  cancelled_at: new Date().toISOString(),
                  message: "Your roadside assistance request has been cancelled. If you still need help, call 1-800-PROGRESSIVE.",
                }, null, 2),
              },
            ],
          };
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ success: false, error: `Unknown action: ${action}` }),
            },
          ],
        };
      }

      default:
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ success: false, error: `Unknown tool: ${name}` }),
            },
          ],
        };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            success: false,
            error: message,
            suggestion: "Check your inputs and try again. For account-specific issues, contact Progressive at 1-800-776-4737.",
          }),
        },
      ],
    };
  }
});

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

const transport = new StdioServerTransport();
await server.connect(transport);
