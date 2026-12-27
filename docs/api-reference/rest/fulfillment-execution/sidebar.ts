import type { SidebarsConfig } from "@docusaurus/plugin-content-docs";

const sidebar: SidebarsConfig = {
  apisidebar: [
    {
      type: "doc",
      id: "api-reference/rest/fulfillment-execution/fulfillment-execution-api",
    },
    {
      type: "category",
      label: "Work Planning Delegation",
      link: {
        type: "doc",
        id: "api-reference/rest/fulfillment-execution/work-planning-delegation",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/request-next-work",
          label: "Ask the Work Planning agent (over A2A) to admit the next unit for a path",
          className: "api-method post",
        },
      ],
    },
    {
      type: "category",
      label: "Tasks",
      link: {
        type: "doc",
        id: "api-reference/rest/fulfillment-execution/tasks",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/create-task",
          label: "Create a task and place it in the pool",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/get-tasks-by-order-ref",
          label: "Look up every task recorded for an order reference",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/claim-next-task",
          label: "PULL-dispatch the best-fit pending task to this station",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/form-work-batch",
          label: "Form this station's pick walk (ADR 0063)",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/get-work-batch",
          label: "Read one work batch (the station's walk)",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/renew-work-batch-lease",
          label: "Renew every open member's task lease (LeaseTogether)",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/renew-lease",
          label: "Extend the active lease held by the claiming station",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/complete-task",
          label: "Complete a task on behalf of the station that claimed it",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/report-pick-shortage",
          label: "Report that a PICK task could not be picked in full",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/confirm-pick-scan",
          label: "Confirm one scan of an each or case GTIN against a PICK task",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/complete-case-break",
          label: "Complete a BREAK_CASE task by breaking the sealed case in inventory-storage",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/seal-package",
          label: "Scan contents and seal a Package for a Pack task's order",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/get-queue-depth",
          label: "Read the pending-task count for a process path (read model)",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/expire-leases",
          label: "Sweep every Claimed task whose lease has expired back to Pending",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/sweep-cpt-misses",
          label: "Sweep every still-open task whose CPT has passed and report it as missed",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/sweep-equipment-waits",
          label: "Sweep the Pending tasks waiting for equipment nobody at their site holds and report each once",
          className: "api-method post",
        },
      ],
    },
    {
      type: "category",
      label: "Stations",
      link: {
        type: "doc",
        id: "api-reference/rest/fulfillment-execution/stations",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/register-station",
          label: "Register or re-register a station",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/get-station-equipment",
          label: "Read the equipment the person at a station holds (read model)",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/claim-next-task",
          label: "PULL-dispatch the best-fit pending task to this station",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/form-work-batch",
          label: "Form this station's pick walk (ADR 0063)",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/get-work-batch",
          label: "Read one work batch (the station's walk)",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/renew-work-batch-lease",
          label: "Renew every open member's task lease (LeaseTogether)",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/check-in-station",
          label: "Check a worker or robot into a station",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/check-out-station",
          label: "Check the current occupant out of a station",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/get-installed-capacity",
          label: "Read how many registered stations hold a given capability (read model)",
          className: "api-method get",
        },
      ],
    },
    {
      type: "category",
      label: "Packages",
      link: {
        type: "doc",
        id: "api-reference/rest/fulfillment-execution/packages",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/seal-package",
          label: "Scan contents and seal a Package for a Pack task's order",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/get-packages-by-order-ref",
          label: "Look up every Package sealed for an order reference",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/get-package",
          label: "Read one Package, including its SLAM outcome",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/run-slam",
          label: "Run the SLAM weigh-check on a sealed package",
          className: "api-method post",
        },
      ],
    },
    {
      type: "category",
      label: "Rebin",
      link: {
        type: "doc",
        id: "api-reference/rest/fulfillment-execution/rebin",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/arrive-at-rebin",
          label: "Record one picked line arriving at the order's Rebin consolidation slot",
          className: "api-method post",
        },
      ],
    },
    {
      type: "category",
      label: "System",
      link: {
        type: "doc",
        id: "api-reference/rest/fulfillment-execution/system",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/get-healthz",
          label: "Liveness check",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/fulfillment-execution/get-readyz",
          label: "Readiness check",
          className: "api-method get",
        },
      ],
    },
  ],
};

export default sidebar.apisidebar;
