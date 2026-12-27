import type { SidebarsConfig } from "@docusaurus/plugin-content-docs";

const sidebar: SidebarsConfig = {
  apisidebar: [
    {
      type: "doc",
      id: "api-reference/rest/warehouse-planning/warehouse-planning",
    },
    {
      type: "category",
      label: "process-capacities",
      link: {
        type: "doc",
        id: "api-reference/rest/warehouse-planning/process-capacities",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/register-process-capacity-constraint",
          label: "Register (or upsert) one capacity constraint",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-effective-process-capacity",
          label: "Get the effective capacity for a process, location and window",
          className: "api-method get",
        },
      ],
    },
    {
      type: "category",
      label: "process-paths",
      link: {
        type: "doc",
        id: "api-reference/rest/warehouse-planning/process-paths",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/list-process-paths",
          label: "List the ProcessPaths (the ACTIVE process flows)",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-process-path",
          label: "Get the ProcessPath an id resolves to",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-process-path-capacity",
          label: "Get a ProcessPath's normalized, end-to-end capacity",
          className: "api-method get",
        },
      ],
    },
    {
      type: "category",
      label: "capacity-plans",
      link: {
        type: "doc",
        id: "api-reference/rest/warehouse-planning/capacity-plans",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/list-capacity-plans",
          label: "List the most recent CapacityPlans",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/create-capacity-plan",
          label: "Create a DRAFT CapacityPlan and compute its shortage",
          className: "api-method post",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/compare-capacity-plans",
          label: "Lay 2 to 5 capacity plan scenarios of one site and window side by side",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-capacity-plan",
          label: "Get a CapacityPlan",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/publish-capacity-plan",
          label: "Publish a DRAFT CapacityPlan",
          className: "api-method post",
        },
      ],
    },
    {
      type: "category",
      label: "station-capacity",
      link: {
        type: "doc",
        id: "api-reference/rest/warehouse-planning/station-capacity",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/declare-station-standard",
          label: "Declare the throughput of ONE station of a process at a site",
          className: "api-method put",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/list-station-standards",
          label: "List the declared station standards",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-storage-capacity",
          label: "Storage positions and stations of a site (read model)",
          className: "api-method get",
        },
      ],
    },
    {
      type: "category",
      label: "demand",
      link: {
        type: "doc",
        id: "api-reference/rest/warehouse-planning/demand",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-expected-demand",
          label: "Expected demand of a site over a window (order-management read model)",
          className: "api-method get",
        },
      ],
    },
    {
      type: "category",
      label: "inbound-demand",
      link: {
        type: "doc",
        id: "api-reference/rest/warehouse-planning/inbound-demand",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/declare-inbound-labour-standard",
          label: "Declare the labour minutes a dock appointment costs at a site for a process path",
          className: "api-method put",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/list-inbound-labour-standards",
          label: "List the declared inbound labour standards",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-inbound-demand",
          label: "Inbound demand of a site over a window (dock-scheduling read model)",
          className: "api-method get",
        },
      ],
    },
    {
      type: "category",
      label: "observed-capacity",
      link: {
        type: "doc",
        id: "api-reference/rest/warehouse-planning/observed-capacity",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-capacity-plan-variance",
          label: "Planned versus observed throughput of a capacity plan (advisory)",
          className: "api-method get",
        },
      ],
    },
    {
      type: "category",
      label: "workload-forecasts",
      link: {
        type: "doc",
        id: "api-reference/rest/warehouse-planning/workload-forecasts",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/receive-workload-forecast",
          label: "Receive the workload forecast of a process path at a site",
          className: "api-method put",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-workload-forecast",
          label: "Read the workload forecast of a process path at a site",
          className: "api-method get",
        },
      ],
    },
    {
      type: "category",
      label: "labour-plans",
      link: {
        type: "doc",
        id: "api-reference/rest/warehouse-planning/labour-plans",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/commit-labour-plan",
          label: "Commit the labour plan of a process path for a shift at a site",
          className: "api-method put",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-labour-plan",
          label: "Read the labour plan of a process path for a shift at a site",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/list-labour-plans",
          label: "List the labour plans of a shift at a site",
          className: "api-method get",
        },
      ],
    },
    {
      type: "category",
      label: "reports",
      link: {
        type: "doc",
        id: "api-reference/rest/warehouse-planning/reports",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-bottleneck-frequency-report",
          label: "How often each bottleneck step (and binding constraint) bound a PUBLISHED plan, by site",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-shortage-trend-report",
          label: "Published plans with shortage and total shortage by site per day",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-plan-throughput-report",
          label: "Plans created vs published per day, and create-to-publish latency by site",
          className: "api-method get",
        },
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-reports-freshness",
          label: "How far the analytics projection is behind",
          className: "api-method get",
        },
      ],
    },
    {
      type: "category",
      label: "shift-projection",
      link: {
        type: "doc",
        id: "api-reference/rest/warehouse-planning/shift-projection",
      },
      items: [
        {
          type: "doc",
          id: "api-reference/rest/warehouse-planning/get-shift-projection",
          label: "Will each process path of a site finish before its cutoffs",
          className: "api-method get",
        },
      ],
    },
  ],
};

export default sidebar.apisidebar;
