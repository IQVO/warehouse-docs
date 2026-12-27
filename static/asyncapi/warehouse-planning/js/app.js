
    const schema = {
  "asyncapi": "2.6.0",
  "info": {
    "title": "warehouse-planning Domain Events",
    "version": "0.9.0",
    "contact": {
      "name": "warehouse-planning maintainers",
      "url": "https://github.com/IQVO/warehouse-planning",
      "email": "warehouse-planning@iqvo.example.com"
    },
    "license": {
      "name": "UNLICENSED"
    },
    "description": "Event catalog for the **warehouse-planning** bounded context (WES\nsubdomain): *can this warehouse process the demand assigned to it?*\n\n**Published (Phase 4).** The `CapacityPlan` aggregate raises four events,\npublished to `warehouse.warehouse-planning.events` through a\n**transactional outbox**: the plan and its already-encoded events are\nwritten in ONE database transaction, and a relay drains them to Kafka\n(at-least-once; the CloudEvents `id` is persisted with the outbox row, so\na retry republishes the same `id` -- consumers dedupe on it). Per plan:\n`CapacityPlanCreated` on creation; on publication\n`CapacityPlanPublished`, plus `CapacityShortageDetected` and\n`BottleneckDetected` only when the plan has a shortage. Publishing a plan\nsupersedes the plan published before it for the same site, location,\npath and window (ADR 0024 decision 3): `CapacityPlanSuperseded` of that\nOLDER plan is queued first, in the same transaction.\nThe `ProcessCapacity` aggregate publishes on the same topic and the same\noutbox: `ProcessCapacityRegistered` when its first (native) constraint\nbrings it into being, `ProcessCapacityChanged` when a registration\nmoves the effective rate (the minimum rate value, the binding\nconstraint, or both); a registration the effective rate does not notice\nraises nothing. ProcessCapacity events are integration-stream only: the\nanalytics fanout carries plan facts only (ADR 0005).\n\n**Published (ADR 0023).** The workload forecast and the shift labour plan\nmoved here from wes-work-planning. `WorkloadForecastReceived` (entity\n`workloadforecast`, key `site_id/path_id`) is raised by every receipt that\nchanged a forecast; `LabourPlanCommitted` (entity `labourplan`, key\n`site_id/shift_id/path_id`) by every commit that changed a labour plan,\ncarrying every field of the plan (workforce-management keeps a copy and\napplies a message only when its `version` is greater than the stored\none); `LabourPlanDriftDetected` (same entity and key) when the heads\nworkforce-management committed differ from the plan's and the drift is\nnew. A PUT that changes nothing raises nothing. All three are written to\nBOTH topics through the same outbox, with the same payload on each.\n\n**Consumed (Phase 3).** `ShiftPlanCommitted` (workforce-management) and\n`LocationSlotRegistered`/`LocationSlotDecommissioned` (facility-layout) keep\nlocal ProcessCapacity read models current; this context never makes a\nlive cross-context call.\n\n**Consumed (ADR 0004).** `OrderAllocated` and\n`OrderPartiallyAllocated` (order-management, topic\n`warehouse.order-management.events`) keep a local expected-demand read\nmodel current under the REQUIRED consumer group `DEMAND_CONSUMER_GROUP`.\nEach order is counted once, at its latest promise cutoff, and attributed to\nthe event's own optional `site_id` (order-management ADR 0050), or to the\nconfigured fallback site (`DEMAND_SITE_ID`) when the event carries none\n(ADR 0021). `OrderRepromised` and every other type are ignored.\n\n**Consumed (ADR 0017, source switched by ADR 0020).** dock-scheduling's\n`DockAppointmentBooked`, `DockAppointmentRescheduled`,\n`DockAppointmentCancelled` and `DockAppointmentNoShow` (topic\n`warehouse.dock-scheduling.events`, group `DOCK_APPOINTMENT_CONSUMER_GROUP`)\nkeep a local inbound-demand read model current: a capacity plan carries the\nINBOUND dock appointments of its window and the labour the operator-declared\ninbound standard attributes to them. Each appointment is attributed to the\n`site_id` of its events; the producer's aggregate `version` orders them (a\nCancelled that arrives before its Booked wins). inbound-receiving's\nappointment events are NO LONGER consumed, and a deployment that still sets\n`INBOUND_DEMAND_CONSUMER_GROUP` is refused at boot. `TaskCompleted`\n(fulfillment-execution, topic `warehouse.fulfillment.events`, group\n`OBSERVED_CAPACITY_CONSUMER_GROUP`) keeps a local observed-capacity read\nmodel current that feeds an ADVISORY planned-versus-observed variance; it\nnever changes a planned capacity and is attributed to the event's optional\n`site_id`, or to the configured fallback site (`DEMAND_SITE_ID`) when the\nevent carries none (ADR 0028). Both consumers dead-letter unusable payloads to\n`<topic>.dlq`.\n\n**Consumed (ADR 0022).** labor-performance's `LaborStandardDefined` and\n`LaborStandardRevised` (topic `warehouse.labor-performance.events`, its\nINTEGRATION topic per its ADR 0038; group `LABOR_STANDARD_CONSUMER_GROUP`)\nkeep a local copy of the engineered labour standards, one record per\n`standard_id`. A capacity plan prices each step of its path with the\nstandard of its task type in force for the plan's site at the window start\n(`labour_requirement`, REST and MCP only: no event this service publishes\ncarries it). Every other type on that topic is ignored, the producer's\nanalytics topic is never read, and an unusable payload is dead-lettered to\n`warehouse.labor-performance.events.dlq`.\n\n**Consumed (ADR 0025).** process-path-management's `ProcessFlowDefined`,\n`ProcessFlowRevised` and `ProcessFlowRetired` (topic\n`warehouse.process-path-management.events`, its INTEGRATION topic; group\n`PROCESS_FLOW_CONSUMER_GROUP`) keep a local copy of the process flows, one\nrow per `flow_id`. Every message is the FULL state of the flow and carries\nits `version`; it is applied only when its version is greater than the\nstored one, so a redelivery, the producer's startup republish and a\nreordered message are harmless. The path capacity resolves a `path_id` from\nan ACTIVE flow first (its steps are the stages' `process_type` values in\norder) and falls back to the locally declared path; the REST and MCP reads\nof a path carry a read-only `source` (`flow` or `local`). Every other type\non that topic is ignored, the producer's analytics topic is never read, and\nan unusable payload (an unknown `process_type`, no stages, a bad status or\nversion) is dead-lettered to `warehouse.process-path-management.events.dlq`.\n\n**Consumed (ADR 0029).** workforce-scheduling's `ShiftScheduled` and `ShiftCancelled`\n(topic `warehouse.workforce-scheduling.events`, its INTEGRATION topic; group\n`SCHEDULED_SHIFT_CONSUMER_GROUP`) keep a local copy of the dated shift calendar, one row\nper `scheduled_shift_id`. The consumer obligations of the producer's contract are all\napplied: (1) the CloudEvents `id` is deduplicated; (2) an event is applied only when its\n`version` is HIGHER than the stored one, never by receive order, so a reschedule (a\n`ShiftScheduled` with a higher version) replaces the window and a late or re-armed older\nevent changes nothing; (3) a `ShiftCancelled` that arrives before any `ShiftScheduled` is\nstored as a tombstone at its version, and a `ShiftScheduled` of a lower or equal version is\nrefused. A labour plan that names a `scheduled_shift_id` fills an omitted `shift_start` and\n`hours` from the copy (REST, ADR 0029), and the labor capacity consumer prefers the shift's\nwindow to the event time for a plan that names one. Every other type on that topic (the\nassociate `Qualification*` events) is ignored, the producer's analytics topic is never read,\nand an unusable payload is dead-lettered to `warehouse.workforce-scheduling.events.dlq`.\n\n**Analytics stream (ADR 0005).** The same four events are ALSO written to\n`warehouse.warehouse-planning.analytics` in the SAME outbox transaction\n(two outbox rows per event, one per topic), as CloudEvents 1.0 with the\nSAME `type` and the SAME `id` per occurrence but\n`dataschema=urn:warehouse:warehouse-planning:analytics:<EventName>:v1`.\nThe three ADR 0023 events get the same analytics copy, with the\nintegration payload unchanged; the projector does not project them yet\n(it acknowledges and ignores them).\nThe integration messages are byte-identical to what they were before the\nstream existed. The analytics payloads are the integration payloads plus\nadditive, analytics-only fields: today `binding_constraint` on\n`CapacityPlanPublished` (the constraint type -- LABOR, STATION, ... --\nbinding the bottleneck step; `\"\"` for a plan created before it was\nrecorded). Only this service's own `planning-projector` consumes it (fixed\nconsumer group, at-least-once, offsets committed after the projection\ncommitted), into a SEPARATE analytical database that\n`planning-reports` serves read-only. Poison messages go to\n`warehouse.warehouse-planning.analytics.dlq`.\n\n**Envelope (mandatory).** Every message is a CloudEvents 1.0 event in\n*structured content mode* (Kafka value = JSON event format) with the Kafka\nheader `content-type: application/cloudevents+json; charset=UTF-8`.\nOptional W3C trace-context headers (`traceparent`, and `tracestate` /\n`baggage` when present) carry the trace of the request that wrote the\noutbox row (ADR 0014); consumers may extract them, and must not require\nthem. All of\n`specversion` (`1.0`), `id`, `source` (`/warehouse/warehouse-planning`),\n`type`, `subject`, `time`, `datacontenttype` (`application/json`) and\n`dataschema` are required; the payload sits under `data`. No flat\nenvelope, no toggle.\n\n**Type naming.** `com.warehouse.wes.warehouse-planning.<entity>.<EventName>`\nwhere `<entity>` is the aggregate that raised the event, lowercase, no\nseparators -- `capacityplan`, `processcapacity`, `workloadforecast` or\n`labourplan`. **dataschema** =\n`urn:warehouse:warehouse-planning:events:<EventName>:v1`. **subject** and\nthe Kafka message key = the aggregate's id: the capacity plan id,\n`<processType>/<location>/<windowStart>/<windowEnd>` for a\nProcessCapacity, `<site_id>/<path_id>` for a WorkloadForecast, or\n`<site_id>/<shift_id>/<path_id>` for a LabourPlan (one aggregate's events\nstay ordered on one partition).\nA breaking payload change gets a new `.v2` type and dataschema, never a\nmutation.\n"
  },
  "servers": {
    "production": {
      "url": "{brokers}",
      "protocol": "kafka",
      "description": "Fleet-shared Kafka broker (host supplied by the deployment environment).",
      "variables": {
        "brokers": {
          "default": "kafka.warehouse-systems.internal:9092"
        }
      }
    }
  },
  "defaultContentType": "application/cloudevents+json",
  "tags": [
    {
      "name": "warehouse-planning",
      "description": "The warehouse-planning bounded context (WES subdomain)."
    },
    {
      "name": "capacity-plan",
      "description": "Events raised by the CapacityPlan aggregate (published, Phase 4)."
    },
    {
      "name": "process-capacity",
      "description": "Events raised by the ProcessCapacity aggregate on constraint registration (published)."
    },
    {
      "name": "workload-forecast",
      "description": "Events raised by the WorkloadForecast aggregate (published, ADR 0023)."
    },
    {
      "name": "labour-plan",
      "description": "Events raised by the LabourPlan aggregate and its drift check (published, ADR 0023)."
    },
    {
      "name": "consumed",
      "description": "Events produced by sibling contexts that this service consumes (Phase 3)."
    },
    {
      "name": "analytics",
      "description": "The analytics stream (ADR 0005): the same capacity-plan events on this service's own analytics topic, consumed only by planning-projector."
    }
  ],
  "channels": {
    "warehouse.warehouse-planning.events": {
      "description": "This service's integration topic (`Topic` in\n`internal/adapters/outbound/kafka/encoder.go`). Written by the outbox\nrelay; key = the raising aggregate's id (plan id,\nprocessType/location/window for a ProcessCapacity, site_id/path_id for a\nWorkloadForecast, site_id/shift_id/path_id for a LabourPlan); every message\ncarries the `content-type: application/cloudevents+json; charset=UTF-8`\nheader (plus the optional W3C `traceparent` of the writing request,\nADR 0014). Dispatch on the full `type`, ignore unknown types, dedupe\non `id`.\n",
      "subscribe": {
        "operationId": "receiveWarehousePlanningEvents",
        "summary": "Receive CapacityPlan, ProcessCapacity, WorkloadForecast, LabourPlan and shift projection events.",
        "description": "Subscribe to this service's event stream. Route on the full `type`:\n`com.warehouse.wes.warehouse-planning.capacityplan.<EventName>` for\nCapacityPlan events,\n`com.warehouse.wes.warehouse-planning.processcapacity.<EventName>`\nfor ProcessCapacity events,\n`com.warehouse.wes.warehouse-planning.workloadforecast.<EventName>`\nfor WorkloadForecast events and\n`com.warehouse.wes.warehouse-planning.labourplan.<EventName>` for\nLabourPlan events.\n",
        "tags": [
          {
            "name": "capacity-plan"
          },
          {
            "name": "process-capacity"
          },
          {
            "name": "workload-forecast"
          },
          {
            "name": "labour-plan"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "CapacityPlanCreated",
              "title": "Capacity plan created",
              "summary": "A DRAFT CapacityPlan was created with its computed shortage.",
              "description": "Raised by the `CapacityPlan` aggregate on `POST /capacity-plans` and queued\nin the transactional outbox in the same transaction as the plan. `type` =\n`com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanCreated`, `subject` and Kafka key = the plan id.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "capacity-plan"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of CapacityPlanCreated.",
                "allOf": [
                  {
                    "type": "object",
                    "description": "CloudEvents 1.0 structured-mode envelope. Every attribute below is required; the context's own payload sits under data.\n",
                    "required": [
                      "specversion",
                      "id",
                      "source",
                      "type",
                      "subject",
                      "time",
                      "datacontenttype",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "specversion": {
                        "type": "string",
                        "const": "1.0",
                        "x-parser-schema-id": "<anonymous-schema-1>"
                      },
                      "id": {
                        "type": "string",
                        "description": "UUID v4, minted once per domain event and persisted with the outbox row, so a redelivery repeats it. Dedupe on it.",
                        "x-parser-schema-id": "<anonymous-schema-2>"
                      },
                      "source": {
                        "type": "string",
                        "example": "/warehouse/warehouse-planning",
                        "x-parser-schema-id": "<anonymous-schema-3>"
                      },
                      "type": {
                        "type": "string",
                        "description": "Full reverse-DNS type; dispatch on the whole string.",
                        "x-parser-schema-id": "<anonymous-schema-4>"
                      },
                      "subject": {
                        "type": "string",
                        "description": "Aggregate instance id (never empty).",
                        "x-parser-schema-id": "<anonymous-schema-5>"
                      },
                      "time": {
                        "type": "string",
                        "format": "date-time",
                        "description": "Domain occurred-at, UTC.",
                        "x-parser-schema-id": "<anonymous-schema-6>"
                      },
                      "datacontenttype": {
                        "type": "string",
                        "const": "application/json",
                        "x-parser-schema-id": "<anonymous-schema-7>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "urn:warehouse:<repo>:events:<EventName>:v<N>.",
                        "x-parser-schema-id": "<anonymous-schema-8>"
                      },
                      "data": {
                        "type": "object",
                        "x-parser-schema-id": "<anonymous-schema-9>"
                      }
                    },
                    "x-parser-schema-id": "CloudEventEnvelope"
                  },
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanCreated",
                        "x-parser-schema-id": "<anonymous-schema-11>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:events:CapacityPlanCreated:v1",
                        "x-parser-schema-id": "<anonymous-schema-12>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Payload of CapacityPlanCreated.",
                        "required": [
                          "plan_id",
                          "warehouse_id",
                          "location",
                          "path_id",
                          "window_start",
                          "window_end",
                          "assigned_demand",
                          "path_capacity",
                          "capacity_over_window",
                          "shortage",
                          "bottleneck_step",
                          "status"
                        ],
                        "properties": {
                          "plan_id": {
                            "type": "string",
                            "description": "The CapacityPlan id (UUID); equals the CloudEvents subject.",
                            "example": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                            "x-parser-schema-id": "<anonymous-schema-13>"
                          },
                          "warehouse_id": {
                            "type": "string",
                            "description": "Warehouse the plan is for.",
                            "example": "WH-1",
                            "x-parser-schema-id": "<anonymous-schema-14>"
                          },
                          "location": {
                            "type": "string",
                            "description": "ProcessCapacity location the plan evaluates.",
                            "example": "PATH-ZONE-A",
                            "x-parser-schema-id": "<anonymous-schema-15>"
                          },
                          "path_id": {
                            "type": "string",
                            "description": "ProcessPath evaluated.",
                            "example": "pick-rebin-pack",
                            "x-parser-schema-id": "<anonymous-schema-16>"
                          },
                          "window_start": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Planning window start (RFC 3339, UTC).",
                            "example": "2026-10-05T08:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-17>"
                          },
                          "window_end": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Planning window end, exclusive (RFC 3339, UTC).",
                            "example": "2026-10-05T16:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-18>"
                          },
                          "assigned_demand": {
                            "type": "number",
                            "format": "double",
                            "description": "Orders assigned to the window.",
                            "example": 12000,
                            "x-parser-schema-id": "<anonymous-schema-19>"
                          },
                          "path_capacity": {
                            "type": "number",
                            "format": "double",
                            "description": "Normalized path capacity, ORDER per HOUR.",
                            "example": 1000,
                            "x-parser-schema-id": "<anonymous-schema-20>"
                          }
                        },
                        "x-parser-schema-id": "CapacityPlanCreatedData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-10>"
                  }
                ],
                "x-parser-schema-id": "CapacityPlanCreatedEvent"
              },
              "examples": [
                {
                  "name": "draftPlanWithShortage",
                  "summary": "A plan for 12000 orders over 8h on Pick -> Rebin -> Pack (1000 ORDER/h): short by 4000.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "6f1c2b7e-4c3a-4a1d-9f0b-6c2b8a7d1e33",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanCreated",
                    "subject": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                    "time": "2026-10-04T21:15:30Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:CapacityPlanCreated:v1",
                    "data": {
                      "plan_id": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                      "warehouse_id": "WH-1",
                      "location": "PATH-ZONE-A",
                      "path_id": "pick-rebin-pack",
                      "window_start": "2026-10-05T08:00:00Z",
                      "window_end": "2026-10-05T16:00:00Z",
                      "assigned_demand": 12000,
                      "path_capacity": 1000,
                      "capacity_over_window": 8000,
                      "shortage": 4000,
                      "bottleneck_step": "REBIN",
                      "status": "DRAFT"
                    }
                  }
                }
              ]
            },
            {
              "name": "CapacityPlanPublished",
              "title": "Capacity plan published",
              "summary": "A DRAFT CapacityPlan was published.",
              "description": "Raised by `CapacityPlan.Publish` on `POST /capacity-plans/{id}/publications`.\nAlways accompanied by `CapacityShortageDetected` and `BottleneckDetected`\nwhen the plan has a shortage. A plan is published at most once. `type` =\n`com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanPublished`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "capacity-plan"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of CapacityPlanPublished.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanPublished",
                        "x-parser-schema-id": "<anonymous-schema-22>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:events:CapacityPlanPublished:v1",
                        "x-parser-schema-id": "<anonymous-schema-23>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Payload of CapacityPlanPublished. site_id is ADDITIVE on the v1 payload — present for plans created after migration 0008, omitted for older plans — and a consumer must treat its absence as unknown (never derive it from warehouse_id or location).",
                        "required": [
                          "plan_id",
                          "warehouse_id",
                          "location",
                          "path_id",
                          "window_start",
                          "window_end",
                          "assigned_demand",
                          "path_capacity",
                          "capacity_over_window",
                          "shortage",
                          "bottleneck_step",
                          "published_at"
                        ],
                        "properties": {
                          "plan_id": {
                            "type": "string",
                            "description": "The CapacityPlan id (UUID); equals the CloudEvents subject.",
                            "example": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                            "x-parser-schema-id": "<anonymous-schema-24>"
                          },
                          "warehouse_id": {
                            "type": "string",
                            "description": "Warehouse the plan is for.",
                            "example": "WH-1",
                            "x-parser-schema-id": "<anonymous-schema-25>"
                          },
                          "site_id": {
                            "type": "string",
                            "description": "Additive, optional. Canonical site the plan is scoped to (a facility-layout Site site_code, the same identifier its SiteCapabilityChanged event publishes). Omitted for plans stored before migration 0008.",
                            "example": "SIM1",
                            "x-parser-schema-id": "<anonymous-schema-26>"
                          },
                          "location": {
                            "type": "string",
                            "description": "ProcessCapacity location the plan evaluates.",
                            "example": "PATH-ZONE-A",
                            "x-parser-schema-id": "<anonymous-schema-27>"
                          },
                          "path_id": {
                            "type": "string",
                            "description": "ProcessPath evaluated.",
                            "example": "pick-rebin-pack",
                            "x-parser-schema-id": "<anonymous-schema-28>"
                          },
                          "window_start": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Planning window start (RFC 3339, UTC).",
                            "example": "2026-10-05T08:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-29>"
                          },
                          "window_end": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Planning window end, exclusive (RFC 3339, UTC).",
                            "example": "2026-10-05T16:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-30>"
                          },
                          "assigned_demand": {
                            "type": "number",
                            "format": "double",
                            "description": "Orders assigned to the window.",
                            "example": 12000,
                            "x-parser-schema-id": "<anonymous-schema-31>"
                          },
                          "path_capacity": {
                            "type": "number",
                            "format": "double",
                            "description": "Normalized path capacity, ORDER per HOUR.",
                            "example": 1000,
                            "x-parser-schema-id": "<anonymous-schema-32>"
                          },
                          "capacity_over_window": {
                            "type": "number",
                            "format": "double",
                            "description": "path_capacity x window hours, in orders.",
                            "example": 8000,
                            "x-parser-schema-id": "<anonymous-schema-33>"
                          },
                          "shortage": {
                            "type": "number",
                            "format": "double",
                            "description": "max(0, assigned_demand - capacity_over_window), in orders. Never negative.",
                            "example": 4000,
                            "x-parser-schema-id": "<anonymous-schema-34>"
                          },
                          "bottleneck_step": {
                            "type": "string",
                            "description": "The ProcessPath step limiting end-to-end flow.",
                            "example": "REBIN",
                            "x-parser-schema-id": "<anonymous-schema-35>"
                          },
                          "published_at": {
                            "type": "string",
                            "format": "date-time",
                            "description": "When the plan was published (RFC 3339, UTC).",
                            "example": "2026-10-04T21:45:10Z",
                            "x-parser-schema-id": "<anonymous-schema-36>"
                          }
                        },
                        "x-parser-schema-id": "CapacityPlanPublishedData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-21>"
                  }
                ],
                "x-parser-schema-id": "CapacityPlanPublishedEvent"
              },
              "examples": [
                {
                  "name": "publishedPlan",
                  "summary": "The section-43 plan, published.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "9a8d7c6b-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanPublished",
                    "subject": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:CapacityPlanPublished:v1",
                    "data": {
                      "plan_id": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                      "warehouse_id": "WH-1",
                      "site_id": "SIM1",
                      "location": "PATH-ZONE-A",
                      "path_id": "pick-rebin-pack",
                      "window_start": "2026-10-05T08:00:00Z",
                      "window_end": "2026-10-05T16:00:00Z",
                      "assigned_demand": 12000,
                      "path_capacity": 1000,
                      "capacity_over_window": 8000,
                      "shortage": 4000,
                      "bottleneck_step": "REBIN",
                      "published_at": "2026-10-04T21:45:10Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "CapacityShortageDetected",
              "title": "Capacity shortage detected",
              "summary": "Published demand exceeds the path capacity over the window.",
              "description": "Raised at publish time, ONLY when `shortage > 0` (demand exactly equal to\nthe capacity over the window is not a shortage). `type` =\n`com.warehouse.wes.warehouse-planning.capacityplan.CapacityShortageDetected`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "capacity-plan"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of CapacityShortageDetected.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityShortageDetected",
                        "x-parser-schema-id": "<anonymous-schema-38>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:events:CapacityShortageDetected:v1",
                        "x-parser-schema-id": "<anonymous-schema-39>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Payload of CapacityShortageDetected. shortage is always > 0 here.",
                        "required": [
                          "plan_id",
                          "warehouse_id",
                          "location",
                          "path_id",
                          "window_start",
                          "window_end",
                          "assigned_demand",
                          "capacity_over_window",
                          "shortage",
                          "bottleneck_step"
                        ],
                        "properties": {
                          "plan_id": {
                            "type": "string",
                            "description": "The CapacityPlan id (UUID); equals the CloudEvents subject.",
                            "example": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                            "x-parser-schema-id": "<anonymous-schema-40>"
                          },
                          "warehouse_id": {
                            "type": "string",
                            "description": "Warehouse the plan is for.",
                            "example": "WH-1",
                            "x-parser-schema-id": "<anonymous-schema-41>"
                          },
                          "location": {
                            "type": "string",
                            "description": "ProcessCapacity location the plan evaluates.",
                            "example": "PATH-ZONE-A",
                            "x-parser-schema-id": "<anonymous-schema-42>"
                          },
                          "path_id": {
                            "type": "string",
                            "description": "ProcessPath evaluated.",
                            "example": "pick-rebin-pack",
                            "x-parser-schema-id": "<anonymous-schema-43>"
                          },
                          "window_start": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Planning window start (RFC 3339, UTC).",
                            "example": "2026-10-05T08:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-44>"
                          },
                          "window_end": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Planning window end, exclusive (RFC 3339, UTC).",
                            "example": "2026-10-05T16:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-45>"
                          },
                          "assigned_demand": {
                            "type": "number",
                            "format": "double",
                            "description": "Orders assigned to the window.",
                            "example": 12000,
                            "x-parser-schema-id": "<anonymous-schema-46>"
                          },
                          "capacity_over_window": {
                            "type": "number",
                            "format": "double",
                            "description": "path_capacity x window hours, in orders.",
                            "example": 8000,
                            "x-parser-schema-id": "<anonymous-schema-47>"
                          },
                          "shortage": {
                            "type": "number",
                            "format": "double",
                            "description": "max(0, assigned_demand - capacity_over_window), in orders. Never negative.",
                            "example": 4000,
                            "x-parser-schema-id": "<anonymous-schema-48>"
                          },
                          "bottleneck_step": {
                            "type": "string",
                            "description": "The ProcessPath step limiting end-to-end flow.",
                            "example": "REBIN",
                            "x-parser-schema-id": "<anonymous-schema-49>"
                          }
                        },
                        "x-parser-schema-id": "CapacityShortageDetectedData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-37>"
                  }
                ],
                "x-parser-schema-id": "CapacityShortageDetectedEvent"
              },
              "examples": [
                {
                  "name": "shortageOf4000",
                  "summary": "12000 orders assigned, 8000 orders of capacity: short by 4000, bound by REBIN.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "3b2a1c0d-9e8f-4d7c-b6a5-4f3e2d1c0b9a",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityShortageDetected",
                    "subject": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:CapacityShortageDetected:v1",
                    "data": {
                      "plan_id": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                      "warehouse_id": "WH-1",
                      "location": "PATH-ZONE-A",
                      "path_id": "pick-rebin-pack",
                      "window_start": "2026-10-05T08:00:00Z",
                      "window_end": "2026-10-05T16:00:00Z",
                      "assigned_demand": 12000,
                      "capacity_over_window": 8000,
                      "shortage": 4000,
                      "bottleneck_step": "REBIN"
                    }
                  }
                }
              ]
            },
            {
              "name": "BottleneckDetected",
              "title": "Bottleneck detected",
              "summary": "Names the path step limiting end-to-end flow of a plan with a shortage.",
              "description": "Raised at publish time together with `CapacityShortageDetected`, ONLY when\nthe plan has a shortage. `type` = `com.warehouse.wes.warehouse-planning.capacityplan.BottleneckDetected`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "capacity-plan"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of BottleneckDetected.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.capacityplan.BottleneckDetected",
                        "x-parser-schema-id": "<anonymous-schema-51>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:events:BottleneckDetected:v1",
                        "x-parser-schema-id": "<anonymous-schema-52>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Payload of BottleneckDetected.",
                        "required": [
                          "plan_id",
                          "warehouse_id",
                          "location",
                          "path_id",
                          "window_start",
                          "window_end",
                          "bottleneck_step",
                          "path_capacity"
                        ],
                        "properties": {
                          "plan_id": {
                            "type": "string",
                            "description": "The CapacityPlan id (UUID); equals the CloudEvents subject.",
                            "example": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                            "x-parser-schema-id": "<anonymous-schema-53>"
                          },
                          "warehouse_id": {
                            "type": "string",
                            "description": "Warehouse the plan is for.",
                            "example": "WH-1",
                            "x-parser-schema-id": "<anonymous-schema-54>"
                          },
                          "location": {
                            "type": "string",
                            "description": "ProcessCapacity location the plan evaluates.",
                            "example": "PATH-ZONE-A",
                            "x-parser-schema-id": "<anonymous-schema-55>"
                          },
                          "path_id": {
                            "type": "string",
                            "description": "ProcessPath evaluated.",
                            "example": "pick-rebin-pack",
                            "x-parser-schema-id": "<anonymous-schema-56>"
                          },
                          "window_start": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Planning window start (RFC 3339, UTC).",
                            "example": "2026-10-05T08:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-57>"
                          },
                          "window_end": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Planning window end, exclusive (RFC 3339, UTC).",
                            "example": "2026-10-05T16:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-58>"
                          },
                          "bottleneck_step": {
                            "type": "string",
                            "description": "The ProcessPath step limiting end-to-end flow.",
                            "example": "REBIN",
                            "x-parser-schema-id": "<anonymous-schema-59>"
                          },
                          "path_capacity": {
                            "type": "number",
                            "format": "double",
                            "description": "Normalized path capacity, ORDER per HOUR.",
                            "example": 1000,
                            "x-parser-schema-id": "<anonymous-schema-60>"
                          }
                        },
                        "x-parser-schema-id": "BottleneckDetectedData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-50>"
                  }
                ],
                "x-parser-schema-id": "BottleneckDetectedEvent"
              },
              "examples": [
                {
                  "name": "rebinBottleneck",
                  "summary": "REBIN limits the Pick -> Rebin -> Pack path to 1000 ORDER/h.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7e6d5c4b-3a29-4180-9f7e-6d5c4b3a2918",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.capacityplan.BottleneckDetected",
                    "subject": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:BottleneckDetected:v1",
                    "data": {
                      "plan_id": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                      "warehouse_id": "WH-1",
                      "location": "PATH-ZONE-A",
                      "path_id": "pick-rebin-pack",
                      "window_start": "2026-10-05T08:00:00Z",
                      "window_end": "2026-10-05T16:00:00Z",
                      "bottleneck_step": "REBIN",
                      "path_capacity": 1000
                    }
                  }
                }
              ]
            },
            {
              "name": "CapacityPlanSuperseded",
              "title": "Capacity plan superseded",
              "summary": "A newer plan of the same site, location, path and window was published; this plan is SUPERSEDED.",
              "description": "Raised when a plan is published while another PUBLISHED plan exists for\nthe same `(site_id, location, path_id, window_start, window_end)` (ADR\n0024 decision 3). `subject`, the Kafka key and `data.plan_id` are the\nOLDER plan, the one superseded; `superseded_by` is the newer plan.\nQueued in the same transaction as, and BEFORE, the newer plan's\n`CapacityPlanPublished` (then `CapacityShortageDetected` and\n`BottleneckDetected` when it is short). SUPERSEDED is terminal: a plan\nis superseded at most once and never published again. It carries the\nolder plan's identity and no quantities. Plans migration 0017 marked\nSUPERSEDED when it backfilled a database holding several PUBLISHED\nplans of one key raised NO event.\n`type` = `com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanSuperseded`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "capacity-plan"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of CapacityPlanSuperseded.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanSuperseded",
                        "x-parser-schema-id": "<anonymous-schema-62>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:events:CapacityPlanSuperseded:v1",
                        "x-parser-schema-id": "<anonymous-schema-63>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Payload of CapacityPlanSuperseded (ADR 0024 decision 3); the identity of the OLDER plan.",
                        "required": [
                          "plan_id",
                          "superseded_by",
                          "warehouse_id",
                          "site_id",
                          "location",
                          "path_id",
                          "window_start",
                          "window_end"
                        ],
                        "properties": {
                          "plan_id": {
                            "type": "string",
                            "description": "The superseded (OLDER) CapacityPlan id (UUID); equals the CloudEvents subject and the Kafka key.",
                            "example": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                            "x-parser-schema-id": "<anonymous-schema-64>"
                          },
                          "superseded_by": {
                            "type": "string",
                            "description": "The id of the newer plan whose publication superseded plan_id.",
                            "example": "9d1f0c2a-7b3e-4f5a-8c6d-2e4b1a0f9c87",
                            "x-parser-schema-id": "<anonymous-schema-65>"
                          },
                          "warehouse_id": {
                            "type": "string",
                            "description": "Warehouse the plan is for.",
                            "example": "WH-1",
                            "x-parser-schema-id": "<anonymous-schema-66>"
                          },
                          "site_id": {
                            "type": "string",
                            "description": "Canonical site (a facility-layout Site site_code) the plan is scoped to; always present, \"\" for a plan stored before migration 0008.\n",
                            "example": "SIM1",
                            "x-parser-schema-id": "<anonymous-schema-67>"
                          },
                          "location": {
                            "type": "string",
                            "description": "ProcessCapacity location the plan evaluates (the same field the plan's other events carry).",
                            "example": "PATH-ZONE-A",
                            "x-parser-schema-id": "<anonymous-schema-68>"
                          },
                          "path_id": {
                            "type": "string",
                            "description": "ProcessPath evaluated.",
                            "example": "pick-rebin-pack",
                            "x-parser-schema-id": "<anonymous-schema-69>"
                          },
                          "window_start": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Planning window start (RFC 3339, UTC).",
                            "example": "2026-10-05T08:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-70>"
                          },
                          "window_end": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Planning window end, exclusive (RFC 3339, UTC).",
                            "example": "2026-10-05T16:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-71>"
                          }
                        },
                        "x-parser-schema-id": "CapacityPlanSupersededData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-61>"
                  }
                ],
                "x-parser-schema-id": "CapacityPlanSupersededEvent"
              },
              "examples": [
                {
                  "name": "scenarioPublished",
                  "summary": "Publishing a second scenario of the window supersedes the plan published before it.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "3c2b1a09-8f7e-4d6c-9b5a-4c3b2a190f8e",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanSuperseded",
                    "subject": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:CapacityPlanSuperseded:v1",
                    "time": "2026-10-04T21:45:10Z",
                    "data": {
                      "plan_id": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                      "superseded_by": "9d1f0c2a-7b3e-4f5a-8c6d-2e4b1a0f9c87",
                      "warehouse_id": "WH-1",
                      "site_id": "SIM1",
                      "location": "PATH-ZONE-A",
                      "path_id": "pick-rebin-pack",
                      "window_start": "2026-10-05T08:00:00Z",
                      "window_end": "2026-10-05T16:00:00Z"
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "pending: new capacity fact (WPL #70); consumer not built yet",
              "name": "ProcessCapacityRegistered",
              "title": "Process capacity registered",
              "summary": "The first constraint brought a ProcessCapacity into being.",
              "description": "Raised by `ProcessCapacity.AddConstraint` when the FIRST constraint of\n(processType, location, window) is registered -- the one that\nestablishes the native unit; its rate is the effective rate at that\nmoment. Raised on `POST /process-capacities` and by the labor-capacity\nconsumer, queued in the transactional outbox in the same transaction\nas the aggregate. `type` =\n`com.warehouse.wes.warehouse-planning.processcapacity.ProcessCapacityRegistered`;\n`subject` and Kafka key =\n`<processType>/<location>/<windowStart>/<windowEnd>`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "process-capacity"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of ProcessCapacityRegistered.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.processcapacity.ProcessCapacityRegistered",
                        "x-parser-schema-id": "<anonymous-schema-73>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:events:ProcessCapacityRegistered:v1",
                        "x-parser-schema-id": "<anonymous-schema-74>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Payload of ProcessCapacityRegistered -- the native constraint that created the aggregate.",
                        "required": [
                          "process_type",
                          "location",
                          "window_start",
                          "window_end",
                          "constraint_type",
                          "quantity",
                          "unit",
                          "period_seconds"
                        ],
                        "properties": {
                          "process_type": {
                            "type": "string",
                            "description": "The warehouse process (PICK, PACK, REBIN, ...).",
                            "example": "PICK",
                            "x-parser-schema-id": "<anonymous-schema-75>"
                          },
                          "location": {
                            "type": "string",
                            "description": "ProcessCapacity location.",
                            "example": "PATH-ZONE-A",
                            "x-parser-schema-id": "<anonymous-schema-76>"
                          },
                          "window_start": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Capacity window start (RFC 3339, UTC).",
                            "example": "2026-10-05T08:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-77>"
                          },
                          "window_end": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Capacity window end, exclusive (RFC 3339, UTC).",
                            "example": "2026-10-05T09:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-78>"
                          },
                          "constraint_type": {
                            "type": "string",
                            "description": "The native constraint type (LABOR, LOCATION, EQUIPMENT, STATION, CONVEYOR, BUFFER, REPLENISHMENT).",
                            "example": "LABOR",
                            "x-parser-schema-id": "<anonymous-schema-79>"
                          },
                          "quantity": {
                            "type": "number",
                            "format": "double",
                            "description": "The constraint's rate quantity; also the effective rate at registration.",
                            "example": 4000,
                            "x-parser-schema-id": "<anonymous-schema-80>"
                          },
                          "unit": {
                            "type": "string",
                            "description": "The aggregate's native unit (UNIT, LINE, ORDER, PACKAGE).",
                            "example": "UNIT",
                            "x-parser-schema-id": "<anonymous-schema-81>"
                          },
                          "period_seconds": {
                            "type": "number",
                            "format": "double",
                            "description": "The rate's time base in seconds.",
                            "example": 3600,
                            "x-parser-schema-id": "<anonymous-schema-82>"
                          }
                        },
                        "x-parser-schema-id": "ProcessCapacityRegisteredData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-72>"
                  }
                ],
                "x-parser-schema-id": "ProcessCapacityRegisteredEvent"
              },
              "examples": [
                {
                  "name": "pickLabor",
                  "summary": "PICK at PATH-ZONE-A for one hour, native LABOR constraint 4000 UNIT/h.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "5d4c3b2a-1f2e-4a3b-9c8d-7e6f5a4b3c2d",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.processcapacity.ProcessCapacityRegistered",
                    "subject": "PICK/PATH-ZONE-A/2026-10-05T08:00:00Z/2026-10-05T09:00:00Z",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:ProcessCapacityRegistered:v1",
                    "data": {
                      "process_type": "PICK",
                      "location": "PATH-ZONE-A",
                      "window_start": "2026-10-05T08:00:00Z",
                      "window_end": "2026-10-05T09:00:00Z",
                      "constraint_type": "LABOR",
                      "quantity": 4000,
                      "unit": "UNIT",
                      "period_seconds": 3600
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "pending: new capacity fact (WPL #70); consumer not built yet",
              "name": "ProcessCapacityChanged",
              "title": "Process capacity changed",
              "summary": "A registration moved a ProcessCapacity's effective rate.",
              "description": "Raised by `ProcessCapacity.AddConstraint` when a registration (new or\nre-registered) changes the effective rate: the minimum rate value,\nthe binding constraint, or both. A registration that leaves the\neffective rate untouched raises nothing. `type` =\n`com.warehouse.wes.warehouse-planning.processcapacity.ProcessCapacityChanged`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "process-capacity"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of ProcessCapacityChanged.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.processcapacity.ProcessCapacityChanged",
                        "x-parser-schema-id": "<anonymous-schema-84>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:events:ProcessCapacityChanged:v1",
                        "x-parser-schema-id": "<anonymous-schema-85>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Payload of ProcessCapacityChanged -- the effective rate before and after the causing registration.",
                        "required": [
                          "process_type",
                          "location",
                          "window_start",
                          "window_end",
                          "constraint_type",
                          "previous_quantity",
                          "previous_unit",
                          "previous_period_seconds",
                          "previous_binding_constraint",
                          "effective_quantity",
                          "effective_unit",
                          "effective_period_seconds",
                          "effective_binding_constraint"
                        ],
                        "properties": {
                          "process_type": {
                            "type": "string",
                            "description": "The warehouse process (PICK, PACK, REBIN, ...).",
                            "example": "PICK",
                            "x-parser-schema-id": "<anonymous-schema-86>"
                          },
                          "location": {
                            "type": "string",
                            "description": "ProcessCapacity location.",
                            "example": "PATH-ZONE-A",
                            "x-parser-schema-id": "<anonymous-schema-87>"
                          },
                          "window_start": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Capacity window start (RFC 3339, UTC).",
                            "example": "2026-10-05T08:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-88>"
                          },
                          "window_end": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Capacity window end, exclusive (RFC 3339, UTC).",
                            "example": "2026-10-05T09:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-89>"
                          },
                          "constraint_type": {
                            "type": "string",
                            "description": "The constraint whose registration caused the change.",
                            "example": "LOCATION",
                            "x-parser-schema-id": "<anonymous-schema-90>"
                          },
                          "previous_quantity": {
                            "type": "number",
                            "format": "double",
                            "description": "Effective rate quantity before the registration.",
                            "example": 4000,
                            "x-parser-schema-id": "<anonymous-schema-91>"
                          },
                          "previous_unit": {
                            "type": "string",
                            "description": "Native unit (identical across constraints of one aggregate).",
                            "example": "UNIT",
                            "x-parser-schema-id": "<anonymous-schema-92>"
                          },
                          "previous_period_seconds": {
                            "type": "number",
                            "format": "double",
                            "description": "Effective rate time base before the registration, in seconds.",
                            "example": 3600,
                            "x-parser-schema-id": "<anonymous-schema-93>"
                          },
                          "previous_binding_constraint": {
                            "type": "string",
                            "description": "The binding constraint before the registration.",
                            "example": "LABOR",
                            "x-parser-schema-id": "<anonymous-schema-94>"
                          },
                          "effective_quantity": {
                            "type": "number",
                            "format": "double",
                            "description": "Effective rate quantity after the registration.",
                            "example": 3500,
                            "x-parser-schema-id": "<anonymous-schema-95>"
                          },
                          "effective_unit": {
                            "type": "string",
                            "description": "Native unit (identical across constraints of one aggregate).",
                            "example": "UNIT",
                            "x-parser-schema-id": "<anonymous-schema-96>"
                          },
                          "effective_period_seconds": {
                            "type": "number",
                            "format": "double",
                            "description": "Effective rate time base after the registration, in seconds.",
                            "example": 3600,
                            "x-parser-schema-id": "<anonymous-schema-97>"
                          },
                          "effective_binding_constraint": {
                            "type": "string",
                            "description": "The binding constraint after the registration.",
                            "example": "LOCATION",
                            "x-parser-schema-id": "<anonymous-schema-98>"
                          },
                          "capacity_over_window": {
                            "type": "number",
                            "format": "double",
                            "description": "path_capacity x window hours, in orders.",
                            "example": 8000,
                            "x-parser-schema-id": "<anonymous-schema-99>"
                          },
                          "shortage": {
                            "type": "number",
                            "format": "double",
                            "description": "max(0, assigned_demand - capacity_over_window), in orders. Never negative.",
                            "example": 4000,
                            "x-parser-schema-id": "<anonymous-schema-100>"
                          },
                          "bottleneck_step": {
                            "type": "string",
                            "description": "The ProcessPath step limiting end-to-end flow.",
                            "example": "REBIN",
                            "x-parser-schema-id": "<anonymous-schema-101>"
                          },
                          "status": {
                            "type": "string",
                            "enum": [
                              "DRAFT"
                            ],
                            "description": "Always DRAFT at creation.",
                            "example": "DRAFT",
                            "x-parser-schema-id": "<anonymous-schema-102>"
                          }
                        },
                        "x-parser-schema-id": "ProcessCapacityChangedData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-83>"
                  }
                ],
                "x-parser-schema-id": "ProcessCapacityChangedEvent"
              },
              "examples": [
                {
                  "name": "locationTakesOver",
                  "summary": "LOCATION 3500 UNIT/h drops below LABOR 4000 UNIT/h and binds.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "4c3b2a19-0e1d-4f2a-8b7c-6d5e4f3a2b1c",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.processcapacity.ProcessCapacityChanged",
                    "subject": "PICK/PATH-ZONE-A/2026-10-05T08:00:00Z/2026-10-05T09:00:00Z",
                    "time": "2026-10-04T21:46:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:ProcessCapacityChanged:v1",
                    "data": {
                      "process_type": "PICK",
                      "location": "PATH-ZONE-A",
                      "window_start": "2026-10-05T08:00:00Z",
                      "window_end": "2026-10-05T09:00:00Z",
                      "constraint_type": "LOCATION",
                      "previous_quantity": 4000,
                      "previous_unit": "UNIT",
                      "previous_period_seconds": 3600,
                      "previous_binding_constraint": "LABOR",
                      "effective_quantity": 3500,
                      "effective_unit": "UNIT",
                      "effective_period_seconds": 3600,
                      "effective_binding_constraint": "LOCATION"
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "pending: new requirement fact (ADR 0023); no context consumes the forecast yet",
              "name": "WorkloadForecastReceived",
              "title": "Workload forecast received",
              "summary": "A receipt replaced the CPT buckets of a (site, path) workload forecast.",
              "description": "Raised by the `WorkloadForecast` aggregate on `PUT /workload-forecasts/{site_id}/{path_id}`\nwhen the receipt changed the buckets (a receipt equal to the stored one raises nothing),\nand queued in the transactional outbox in the same transaction as the forecast. It\ncarries the totals, not the buckets. `type` =\n`com.warehouse.wes.warehouse-planning.workloadforecast.WorkloadForecastReceived`;\n`subject` and Kafka key = `<site_id>/<path_id>`. A superset of wes-work-planning's\nretired `ChargeForecastReceived` (ADR 0023 decision 1).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "workload-forecast"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of WorkloadForecastReceived.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.workloadforecast.WorkloadForecastReceived",
                        "x-parser-schema-id": "<anonymous-schema-104>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:events:WorkloadForecastReceived:v1",
                        "x-parser-schema-id": "<anonymous-schema-105>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Payload of WorkloadForecastReceived (the same on the integration and the analytics topic).",
                        "required": [
                          "site_id",
                          "path_id",
                          "total_quantity",
                          "bucket_count",
                          "received_at",
                          "version"
                        ],
                        "properties": {
                          "site_id": {
                            "type": "string",
                            "description": "Canonical facility-layout site code the forecast is for (ADR 0012).",
                            "example": "SIM1",
                            "x-parser-schema-id": "<anonymous-schema-106>"
                          },
                          "path_id": {
                            "type": "string",
                            "description": "The process path the volume is due on, in upper case (trimmed), whatever case it was received in.",
                            "example": "PICK",
                            "x-parser-schema-id": "<anonymous-schema-107>"
                          },
                          "total_quantity": {
                            "type": "integer",
                            "format": "int64",
                            "minimum": 0,
                            "description": "Sum of every CPT bucket's quantity, in units.",
                            "example": 12000,
                            "x-parser-schema-id": "<anonymous-schema-108>"
                          },
                          "bucket_count": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "Number of CPT buckets in the receipt (at least one).",
                            "example": 3,
                            "x-parser-schema-id": "<anonymous-schema-109>"
                          },
                          "received_at": {
                            "type": "string",
                            "format": "date-time",
                            "description": "When the current buckets were received (RFC 3339, UTC); also the CloudEvents time.",
                            "example": "2026-10-04T21:45:10Z",
                            "x-parser-schema-id": "<anonymous-schema-110>"
                          },
                          "version": {
                            "type": "integer",
                            "format": "int64",
                            "minimum": 1,
                            "description": "The forecast version; starts at 1, +1 per receipt that changed the buckets.",
                            "example": 2,
                            "x-parser-schema-id": "<anonymous-schema-111>"
                          }
                        },
                        "x-parser-schema-id": "WorkloadForecastReceivedData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-103>"
                  }
                ],
                "x-parser-schema-id": "WorkloadForecastReceivedEvent"
              },
              "examples": [
                {
                  "name": "threeBuckets",
                  "summary": "The second receipt for SIM1's pick path, 12000 units over three CPT buckets.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "1c9d8e7f-6a5b-4c3d-9e2f-1a0b9c8d7e6f",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.workloadforecast.WorkloadForecastReceived",
                    "subject": "SIM1/PICK",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:WorkloadForecastReceived:v1",
                    "data": {
                      "site_id": "SIM1",
                      "path_id": "PICK",
                      "total_quantity": 12000,
                      "bucket_count": 3,
                      "received_at": "2026-10-04T21:45:10Z",
                      "version": 2
                    }
                  }
                }
              ]
            },
            {
              "name": "LabourPlanCommitted",
              "title": "Labour plan committed",
              "summary": "The heads a process path needs for one shift at one site were committed or revised.",
              "description": "Raised by the `LabourPlan` aggregate on `PUT /labour-plans/{site_id}/{shift_id}/{path_id}`\nwhen the commit created or changed the plan (a PUT that changes nothing raises nothing\nand keeps the version), queued in the transactional outbox in the same transaction as\nthe plan. Carries every field of the plan. `planned_heads` is the caller's\n(`heads_source` `request`) or derived from the stored workload forecast as\n`ceil(units due in [shift_start, shift_start + hours) / (rate_units_per_hour x hours))`\n(`heads_source` `forecast`). `shift_start` is OMITTED (not null) when the plan has none.\n`scheduled_shift_id` (additive to v1, ADR 0029) names the workforce-scheduling shift the plan\nis for, next to the legacy `shift_id`; it is OMITTED (never null, never empty) when the plan\nnames none, so a consumer that does not know it reads exactly what it always read.\nworkforce-management keeps a copy (its ADR 0043) and applies a message only when its\n`version` is greater than the stored one. `type` =\n`com.warehouse.wes.warehouse-planning.labourplan.LabourPlanCommitted`; `subject` and\nKafka key = `<site_id>/<shift_id>/<path_id>` (ADR 0023 decision 2).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "labour-plan"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of LabourPlanCommitted.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.labourplan.LabourPlanCommitted",
                        "x-parser-schema-id": "<anonymous-schema-113>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:events:LabourPlanCommitted:v1",
                        "x-parser-schema-id": "<anonymous-schema-114>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Payload of LabourPlanCommitted (the same on the integration and the analytics topic): every field of the labour plan. shift_start is optional and OMITTED (never null) when the plan has none.",
                        "required": [
                          "site_id",
                          "shift_id",
                          "path_id",
                          "planned_heads",
                          "rate_units_per_hour",
                          "hours",
                          "installed_stations",
                          "heads_source",
                          "version"
                        ],
                        "properties": {
                          "site_id": {
                            "type": "string",
                            "description": "Canonical facility-layout site code.",
                            "example": "SIM1",
                            "x-parser-schema-id": "<anonymous-schema-115>"
                          },
                          "shift_id": {
                            "type": "string",
                            "description": "The shift the plan is for.",
                            "example": "SHIFT-AM",
                            "x-parser-schema-id": "<anonymous-schema-116>"
                          },
                          "path_id": {
                            "type": "string",
                            "description": "The process path the heads are planned on, in upper case (trimmed), whatever case it was committed in.",
                            "example": "PICK",
                            "x-parser-schema-id": "<anonymous-schema-117>"
                          },
                          "planned_heads": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Heads the path needs for the shift; never above installed_stations.",
                            "example": 15,
                            "x-parser-schema-id": "<anonymous-schema-118>"
                          },
                          "rate_units_per_hour": {
                            "type": "number",
                            "format": "double",
                            "exclusiveMinimum": 0,
                            "description": "Planned rate per head, units per hour.",
                            "example": 112.5,
                            "x-parser-schema-id": "<anonymous-schema-119>"
                          },
                          "hours": {
                            "type": "number",
                            "format": "double",
                            "exclusiveMinimum": 0,
                            "description": "Planned hours of the shift.",
                            "example": 7.5,
                            "x-parser-schema-id": "<anonymous-schema-120>"
                          },
                          "installed_stations": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Caller-supplied station count of the path.",
                            "example": 16,
                            "x-parser-schema-id": "<anonymous-schema-121>"
                          },
                          "shift_start": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Optional shift start (RFC 3339, UTC); absent when the plan has none.",
                            "example": "2026-10-05T08:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-122>"
                          },
                          "heads_source": {
                            "type": "string",
                            "enum": [
                              "request",
                              "forecast"
                            ],
                            "description": "request = the caller sent planned_heads; forecast = derived from the stored workload forecast.",
                            "example": "forecast",
                            "x-parser-schema-id": "<anonymous-schema-123>"
                          },
                          "scheduled_shift_id": {
                            "type": "string",
                            "minLength": 1,
                            "description": "Optional, additive to v1 (docs/adr/0029): the workforce-scheduling shift the plan names, next to the legacy shift_id. OMITTED (never null, never empty) when the plan names none.",
                            "example": "0194f3c2-7b1a-7c3e-8a5d-1234567890ab",
                            "x-parser-schema-id": "<anonymous-schema-124>"
                          },
                          "version": {
                            "type": "integer",
                            "format": "int64",
                            "minimum": 1,
                            "description": "The plan version; starts at 1, +1 per commit that changed the plan. Apply only a greater one.",
                            "example": 3,
                            "x-parser-schema-id": "<anonymous-schema-125>"
                          }
                        },
                        "x-parser-schema-id": "LabourPlanCommittedData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-112>"
                  }
                ],
                "x-parser-schema-id": "LabourPlanCommittedEvent"
              },
              "examples": [
                {
                  "name": "derivedFromTheForecast",
                  "summary": "15 heads derived from the forecast: ceil(12000 / (112.5 x 7.5)), shift starting 08:00Z.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "2b3c4d5e-6f70-4a81-9b2c-3d4e5f607182",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.labourplan.LabourPlanCommitted",
                    "subject": "SIM1/SHIFT-AM/PICK",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:LabourPlanCommitted:v1",
                    "data": {
                      "site_id": "SIM1",
                      "shift_id": "SHIFT-AM",
                      "path_id": "PICK",
                      "planned_heads": 15,
                      "rate_units_per_hour": 112.5,
                      "hours": 7.5,
                      "installed_stations": 16,
                      "shift_start": "2026-10-05T08:00:00Z",
                      "heads_source": "forecast",
                      "version": 3
                    }
                  }
                },
                {
                  "name": "requestedWithoutShiftStart",
                  "summary": "12 heads sent by the caller, no shift start (shift_start absent).",
                  "payload": {
                    "specversion": "1.0",
                    "id": "8e7d6c5b-4a39-4281-a7f6-e5d4c3b2a190",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.labourplan.LabourPlanCommitted",
                    "subject": "SIM1/SHIFT-AM/PICK",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:LabourPlanCommitted:v1",
                    "data": {
                      "site_id": "SIM1",
                      "shift_id": "SHIFT-AM",
                      "path_id": "PICK",
                      "planned_heads": 12,
                      "rate_units_per_hour": 112.5,
                      "hours": 7.5,
                      "installed_stations": 16,
                      "heads_source": "request",
                      "version": 1
                    }
                  }
                },
                {
                  "name": "namesAScheduledShift",
                  "summary": "The plan of example 1 naming a scheduled shift (scheduled_shift_id present, next to the legacy shift_id).",
                  "payload": {
                    "specversion": "1.0",
                    "id": "6f1c2b7e-4c3a-4a1d-9f0b-6c2b8a7d1e33",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.labourplan.LabourPlanCommitted",
                    "subject": "SIM1/SHIFT-AM/PICK",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:LabourPlanCommitted:v1",
                    "data": {
                      "site_id": "SIM1",
                      "shift_id": "SHIFT-AM",
                      "path_id": "PICK",
                      "planned_heads": 15,
                      "rate_units_per_hour": 112.5,
                      "hours": 7.5,
                      "installed_stations": 16,
                      "shift_start": "2026-10-05T08:00:00Z",
                      "heads_source": "forecast",
                      "scheduled_shift_id": "0194f3c2-7b1a-7c3e-8a5d-1234567890ab",
                      "version": 3
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "pending: new requirement fact (ADR 0023 decision 3); surfaced to planners, no consumer yet",
              "name": "LabourPlanDriftDetected",
              "title": "Labour plan drift detected",
              "summary": "The heads workforce-management committed for a (site, shift, path) differ from the labour plan.",
              "description": "Raised when the committed heads (workforce-management's `ShiftPlanCommitted`) differ\nfrom the labour plan's `planned_heads` for the same `(site_id, shift_id, path_id)` and\nthe drift is new: non-zero and different from the last drift recorded for that key. It\nnever corrects either side. `drift_heads` = `committed_heads - planned_heads` (positive\nwhen workforce committed more heads than the plan requires). `type` =\n`com.warehouse.wes.warehouse-planning.labourplan.LabourPlanDriftDetected`; `subject` and\nKafka key = `<site_id>/<shift_id>/<path_id>` (ADR 0023 decision 3).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "labour-plan"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of LabourPlanDriftDetected.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.labourplan.LabourPlanDriftDetected",
                        "x-parser-schema-id": "<anonymous-schema-127>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:events:LabourPlanDriftDetected:v1",
                        "x-parser-schema-id": "<anonymous-schema-128>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Payload of LabourPlanDriftDetected (the same on the integration and the analytics topic).",
                        "required": [
                          "site_id",
                          "shift_id",
                          "path_id",
                          "planned_heads",
                          "committed_heads",
                          "drift_heads"
                        ],
                        "properties": {
                          "site_id": {
                            "type": "string",
                            "example": "SIM1",
                            "x-parser-schema-id": "<anonymous-schema-129>"
                          },
                          "shift_id": {
                            "type": "string",
                            "example": "SHIFT-AM",
                            "x-parser-schema-id": "<anonymous-schema-130>"
                          },
                          "path_id": {
                            "type": "string",
                            "description": "The process path of the plan and the commitment, in upper case (trimmed).",
                            "example": "PICK",
                            "x-parser-schema-id": "<anonymous-schema-131>"
                          },
                          "planned_heads": {
                            "type": "integer",
                            "description": "The labour plan's planned heads.",
                            "example": 15,
                            "x-parser-schema-id": "<anonymous-schema-132>"
                          },
                          "committed_heads": {
                            "type": "integer",
                            "description": "The heads workforce-management committed for the same (site, shift, path).",
                            "example": 12,
                            "x-parser-schema-id": "<anonymous-schema-133>"
                          },
                          "drift_heads": {
                            "type": "integer",
                            "description": "committed_heads - planned_heads; never 0 (a zero drift raises nothing).",
                            "example": -3,
                            "x-parser-schema-id": "<anonymous-schema-134>"
                          }
                        },
                        "x-parser-schema-id": "LabourPlanDriftDetectedData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-126>"
                  }
                ],
                "x-parser-schema-id": "LabourPlanDriftDetectedEvent"
              },
              "examples": [
                {
                  "name": "threeHeadsShort",
                  "summary": "Workforce committed 12 heads against a plan of 15.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "5f4e3d2c-1b0a-4987-8a6b-5c4d3e2f1a09",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.labourplan.LabourPlanDriftDetected",
                    "subject": "SIM1/SHIFT-AM/PICK",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:LabourPlanDriftDetected:v1",
                    "data": {
                      "site_id": "SIM1",
                      "shift_id": "SHIFT-AM",
                      "path_id": "PICK",
                      "planned_heads": 15,
                      "committed_heads": 12,
                      "drift_heads": -3
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "pending: intended consumer workforce-management (move recommendations) is not built yet",
              "name": "PathProjectionUpdated",
              "title": "Path projection updated",
              "summary": "Projection of one path at one instant.",
              "description": "Full snapshot (ADR 0031); apply only a greater `version`. Key and subject `<site_id>/<path_id>`. Counts only.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "shift-projection"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of PathProjectionUpdated.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.shiftprojection.PathProjectionUpdated",
                        "x-parser-schema-id": "<anonymous-schema-136>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:events:PathProjectionUpdated:v1",
                        "x-parser-schema-id": "<anonymous-schema-137>"
                      },
                      "data": {
                        "type": "object",
                        "required": [
                          "site_id",
                          "path_id",
                          "state",
                          "backlog_units",
                          "evaluated_at",
                          "version"
                        ],
                        "properties": {
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-138>"
                          },
                          "path_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-139>"
                          },
                          "state": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-140>"
                          },
                          "working_heads": {
                            "type": "integer",
                            "x-parser-schema-id": "<anonymous-schema-141>"
                          },
                          "required_heads": {
                            "type": "integer",
                            "x-parser-schema-id": "<anonymous-schema-142>"
                          },
                          "installed_stations": {
                            "type": "integer",
                            "x-parser-schema-id": "<anonymous-schema-143>"
                          },
                          "backlog_units": {
                            "type": "integer",
                            "x-parser-schema-id": "<anonymous-schema-144>"
                          },
                          "earliest_at_risk_cutoff": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-145>"
                          },
                          "rate": {
                            "type": "number",
                            "x-parser-schema-id": "<anonymous-schema-146>"
                          },
                          "rate_source": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-147>"
                          },
                          "evaluated_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-148>"
                          },
                          "version": {
                            "type": "integer",
                            "x-parser-schema-id": "<anonymous-schema-149>"
                          }
                        },
                        "x-parser-schema-id": "PathProjectionUpdatedData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-135>"
                  }
                ],
                "x-parser-schema-id": "PathProjectionUpdatedEvent"
              },
              "examples": [
                {
                  "name": "example",
                  "summary": "Projection of one path at one instant.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.shiftprojection.PathProjectionUpdated",
                    "subject": "SIM1/PICK",
                    "time": "2026-12-26T12:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:PathProjectionUpdated:v1",
                    "data": {
                      "site_id": "SIM1",
                      "path_id": "PICK",
                      "state": "AT_RISK",
                      "working_heads": 2,
                      "required_heads": 4,
                      "installed_stations": 6,
                      "backlog_units": 120,
                      "earliest_at_risk_cutoff": "2026-12-26T13:00:00Z",
                      "rate": 40,
                      "rate_source": "observed",
                      "evaluated_at": "2026-12-26T12:00:00Z",
                      "version": 3
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "pending: intended consumer workforce-management (move recommendations) is not built yet",
              "name": "CutoffAtRisk",
              "title": "Cutoff at risk",
              "summary": "A cutoff of a path is projected to be missed.",
              "description": "Raised once per latched (site, path, cutoff) (ADR 0031).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "shift-projection"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of CutoffAtRisk.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.shiftprojection.CutoffAtRisk",
                        "x-parser-schema-id": "<anonymous-schema-151>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:events:CutoffAtRisk:v1",
                        "x-parser-schema-id": "<anonymous-schema-152>"
                      },
                      "data": {
                        "type": "object",
                        "required": [
                          "site_id",
                          "path_id",
                          "cutoff_at",
                          "backlog_units",
                          "working_heads",
                          "evaluated_at"
                        ],
                        "properties": {
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-153>"
                          },
                          "path_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-154>"
                          },
                          "cutoff_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-155>"
                          },
                          "backlog_units": {
                            "type": "integer",
                            "x-parser-schema-id": "<anonymous-schema-156>"
                          },
                          "working_heads": {
                            "type": "integer",
                            "x-parser-schema-id": "<anonymous-schema-157>"
                          },
                          "required_heads": {
                            "type": "integer",
                            "x-parser-schema-id": "<anonymous-schema-158>"
                          },
                          "projected_completion_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-159>"
                          },
                          "evaluated_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-160>"
                          }
                        },
                        "x-parser-schema-id": "CutoffAtRiskData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-150>"
                  }
                ],
                "x-parser-schema-id": "CutoffAtRiskEvent"
              },
              "examples": [
                {
                  "name": "example",
                  "summary": "A cutoff of a path is projected to be missed.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.shiftprojection.CutoffAtRisk",
                    "subject": "SIM1/PICK",
                    "time": "2026-12-26T12:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:CutoffAtRisk:v1",
                    "data": {
                      "site_id": "SIM1",
                      "path_id": "PICK",
                      "cutoff_at": "2026-12-26T13:00:00Z",
                      "backlog_units": 120,
                      "working_heads": 2,
                      "required_heads": 4,
                      "projected_completion_at": "2026-12-26T13:30:00Z",
                      "evaluated_at": "2026-12-26T12:00:00Z"
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "pending: intended consumer workforce-management (move recommendations) is not built yet",
              "name": "CutoffRiskCleared",
              "title": "Cutoff risk cleared",
              "summary": "The alert of one cutoff ended.",
              "description": "Raised when a latched cutoff clears (ADR 0031).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "shift-projection"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of CutoffRiskCleared.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.shiftprojection.CutoffRiskCleared",
                        "x-parser-schema-id": "<anonymous-schema-162>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:events:CutoffRiskCleared:v1",
                        "x-parser-schema-id": "<anonymous-schema-163>"
                      },
                      "data": {
                        "type": "object",
                        "required": [
                          "site_id",
                          "path_id",
                          "cutoff_at",
                          "evaluated_at"
                        ],
                        "properties": {
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-164>"
                          },
                          "path_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-165>"
                          },
                          "cutoff_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-166>"
                          },
                          "evaluated_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-167>"
                          }
                        },
                        "x-parser-schema-id": "CutoffRiskClearedData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-161>"
                  }
                ],
                "x-parser-schema-id": "CutoffRiskClearedEvent"
              },
              "examples": [
                {
                  "name": "example",
                  "summary": "The alert of one cutoff ended.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.shiftprojection.CutoffRiskCleared",
                    "subject": "SIM1/PICK",
                    "time": "2026-12-26T12:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:CutoffRiskCleared:v1",
                    "data": {
                      "site_id": "SIM1",
                      "path_id": "PICK",
                      "cutoff_at": "2026-12-26T13:00:00Z",
                      "evaluated_at": "2026-12-26T12:00:00Z"
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.warehouse-planning.analytics": {
      "description": "This service's analytics topic (`AnalyticsTopic` in\n`internal/adapters/outbound/kafka/analytics_encoder.go`; ADR 0005). Written by\nthe SAME outbox relay, from rows inserted in the same transaction as the\nintegration rows; key = the raising aggregate's id, as on the integration\ntopic. Consumed ONLY by this service's\n`planning-projector` under a fixed consumer group read from env\n`ANALYTICS_CONSUMER_GROUP` (at-least-once; the offset is committed after the\nprojection and the dedupe mark committed together in the analytical database).\nThe projector dedupes on `id`, ignores unknown types, skips (with a rate-limited\nWARN) anything that is not CloudEvents 1.0, and dead-letters a known type with an\nunusable payload to `warehouse.warehouse-planning.analytics.dlq` (raw bytes plus\n`x-dlq-*` headers). Not an integration contract: other contexts consume the\nintegration topic.\n",
      "subscribe": {
        "operationId": "receiveCapacityPlanAnalyticsEvents",
        "summary": "Receive the CapacityPlan, WorkloadForecast and LabourPlan analytics events.",
        "description": "Route on the full `type`; the payloads are the integration payloads plus\nthe additive analytics-only fields documented per message (none on the\nWorkloadForecast and LabourPlan copies). The projector folds the four\nCapacityPlan types and acknowledges every other type unprojected\n(CapacityPlanSuperseded included).\n",
        "tags": [
          {
            "name": "analytics"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "CapacityPlanCreatedAnalytics",
              "title": "Capacity plan created (analytics stream)",
              "summary": "The analytics copy of CapacityPlanCreated.",
              "description": "Same `type`, same `id`, same payload as the integration CapacityPlanCreated;\nonly `dataschema` differs (`urn:warehouse:warehouse-planning:analytics:CapacityPlanCreated:v1`).\nThe projector uses the CloudEvents `time` as the plan's creation instant.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of CapacityPlanCreated on the analytics topic.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanCreated",
                        "x-parser-schema-id": "<anonymous-schema-169>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:analytics:CapacityPlanCreated:v1",
                        "x-parser-schema-id": "<anonymous-schema-170>"
                      },
                      "data": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[1].properties.data"
                    },
                    "x-parser-schema-id": "<anonymous-schema-168>"
                  }
                ],
                "x-parser-schema-id": "CapacityPlanCreatedAnalyticsEvent"
              },
              "examples": [
                {
                  "name": "draftPlanWithShortage",
                  "summary": "Same example as the integration message, analytics dataschema.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "6f1c2b7e-4c3a-4a1d-9f0b-6c2b8a7d1e33",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanCreated",
                    "subject": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                    "time": "2026-10-04T21:15:30Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:analytics:CapacityPlanCreated:v1",
                    "data": {
                      "plan_id": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                      "warehouse_id": "WH-1",
                      "location": "PATH-ZONE-A",
                      "path_id": "pick-rebin-pack",
                      "window_start": "2026-10-05T08:00:00Z",
                      "window_end": "2026-10-05T16:00:00Z",
                      "assigned_demand": 12000,
                      "path_capacity": 1000,
                      "capacity_over_window": 8000,
                      "shortage": 4000,
                      "bottleneck_step": "REBIN",
                      "status": "DRAFT"
                    }
                  }
                }
              ]
            },
            {
              "name": "CapacityPlanPublishedAnalytics",
              "title": "Capacity plan published (analytics stream)",
              "summary": "The analytics copy of CapacityPlanPublished, plus binding_constraint.",
              "description": "Same `type` and `id` as the integration CapacityPlanPublished; the payload adds\n`binding_constraint` (additive, analytics-only): the constraint type binding the\nbottleneck step, which the bottleneck-frequency report groups by. The projector\nuses the CloudEvents `time` as the plan's publication instant.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of CapacityPlanPublished on the analytics topic.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanPublished",
                        "x-parser-schema-id": "<anonymous-schema-172>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:analytics:CapacityPlanPublished:v1",
                        "x-parser-schema-id": "<anonymous-schema-173>"
                      },
                      "data": {
                        "description": "Payload of CapacityPlanPublished on the analytics topic -- the integration payload plus binding_constraint.",
                        "allOf": [
                          "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[1].payload.allOf[1].properties.data",
                          {
                            "type": "object",
                            "required": [
                              "binding_constraint"
                            ],
                            "properties": {
                              "binding_constraint": {
                                "type": "string",
                                "description": "Additive, analytics-only. The constraint type binding the bottleneck step (LABOR, STATION, ...); empty for a plan created before it was recorded.\n",
                                "example": "STATION",
                                "x-parser-schema-id": "<anonymous-schema-175>"
                              }
                            },
                            "x-parser-schema-id": "<anonymous-schema-174>"
                          }
                        ],
                        "x-parser-schema-id": "CapacityPlanPublishedAnalyticsData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-171>"
                  }
                ],
                "x-parser-schema-id": "CapacityPlanPublishedAnalyticsEvent"
              },
              "examples": [
                {
                  "name": "publishedPlan",
                  "summary": "The published plan, bound by STATION at REBIN.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "9a8d7c6b-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanPublished",
                    "subject": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:analytics:CapacityPlanPublished:v1",
                    "data": {
                      "plan_id": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                      "warehouse_id": "WH-1",
                      "site_id": "SIM1",
                      "location": "PATH-ZONE-A",
                      "path_id": "pick-rebin-pack",
                      "window_start": "2026-10-05T08:00:00Z",
                      "window_end": "2026-10-05T16:00:00Z",
                      "assigned_demand": 12000,
                      "path_capacity": 1000,
                      "capacity_over_window": 8000,
                      "shortage": 4000,
                      "bottleneck_step": "REBIN",
                      "published_at": "2026-10-04T21:45:10Z",
                      "binding_constraint": "STATION"
                    }
                  }
                }
              ]
            },
            {
              "name": "CapacityShortageDetectedAnalytics",
              "title": "Capacity shortage detected (analytics stream)",
              "summary": "The analytics copy of CapacityShortageDetected.",
              "description": "Same `type`, `id` and payload as the integration CapacityShortageDetected; only\n`dataschema` differs.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of CapacityShortageDetected on the analytics topic.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityShortageDetected",
                        "x-parser-schema-id": "<anonymous-schema-177>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:analytics:CapacityShortageDetected:v1",
                        "x-parser-schema-id": "<anonymous-schema-178>"
                      },
                      "data": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[2].payload.allOf[1].properties.data"
                    },
                    "x-parser-schema-id": "<anonymous-schema-176>"
                  }
                ],
                "x-parser-schema-id": "CapacityShortageDetectedAnalyticsEvent"
              },
              "examples": [
                {
                  "name": "shortageOf4000",
                  "summary": "Short by 4000, bound by REBIN.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "3b2a1c0d-9e8f-4d7c-b6a5-4f3e2d1c0b9a",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityShortageDetected",
                    "subject": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:analytics:CapacityShortageDetected:v1",
                    "data": {
                      "plan_id": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                      "warehouse_id": "WH-1",
                      "location": "PATH-ZONE-A",
                      "path_id": "pick-rebin-pack",
                      "window_start": "2026-10-05T08:00:00Z",
                      "window_end": "2026-10-05T16:00:00Z",
                      "assigned_demand": 12000,
                      "capacity_over_window": 8000,
                      "shortage": 4000,
                      "bottleneck_step": "REBIN"
                    }
                  }
                }
              ]
            },
            {
              "name": "BottleneckDetectedAnalytics",
              "title": "Bottleneck detected (analytics stream)",
              "summary": "The analytics copy of BottleneckDetected.",
              "description": "Same `type`, `id` and payload as the integration BottleneckDetected; only\n`dataschema` differs.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of BottleneckDetected on the analytics topic.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.capacityplan.BottleneckDetected",
                        "x-parser-schema-id": "<anonymous-schema-180>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:analytics:BottleneckDetected:v1",
                        "x-parser-schema-id": "<anonymous-schema-181>"
                      },
                      "data": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[3].payload.allOf[1].properties.data"
                    },
                    "x-parser-schema-id": "<anonymous-schema-179>"
                  }
                ],
                "x-parser-schema-id": "BottleneckDetectedAnalyticsEvent"
              },
              "examples": [
                {
                  "name": "rebinBottleneck",
                  "summary": "REBIN limits the path to 1000 ORDER/h.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7e6d5c4b-3a29-4180-9f7e-6d5c4b3a2918",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.capacityplan.BottleneckDetected",
                    "subject": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:analytics:BottleneckDetected:v1",
                    "data": {
                      "plan_id": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                      "warehouse_id": "WH-1",
                      "location": "PATH-ZONE-A",
                      "path_id": "pick-rebin-pack",
                      "window_start": "2026-10-05T08:00:00Z",
                      "window_end": "2026-10-05T16:00:00Z",
                      "bottleneck_step": "REBIN",
                      "path_capacity": 1000
                    }
                  }
                }
              ]
            },
            {
              "name": "CapacityPlanSupersededAnalytics",
              "title": "Capacity plan superseded (analytics stream)",
              "summary": "The analytics copy of CapacityPlanSuperseded.",
              "description": "Same `type`, `id` and payload as the integration CapacityPlanSuperseded;\nonly `dataschema` differs. The projector acknowledges it unprojected.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of CapacityPlanSuperseded on the analytics topic.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanSuperseded",
                        "x-parser-schema-id": "<anonymous-schema-183>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:analytics:CapacityPlanSuperseded:v1",
                        "x-parser-schema-id": "<anonymous-schema-184>"
                      },
                      "data": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[4].payload.allOf[1].properties.data"
                    },
                    "x-parser-schema-id": "<anonymous-schema-182>"
                  }
                ],
                "x-parser-schema-id": "CapacityPlanSupersededAnalyticsEvent"
              },
              "examples": [
                {
                  "name": "scenarioPublished",
                  "summary": "The analytics copy of a supersede.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "3c2b1a09-8f7e-4d6c-9b5a-4c3b2a190f8e",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.capacityplan.CapacityPlanSuperseded",
                    "subject": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:analytics:CapacityPlanSuperseded:v1",
                    "time": "2026-10-04T21:45:10Z",
                    "data": {
                      "plan_id": "0b7a4c1e-5d52-4f0e-9a39-6c1f2f3a8b10",
                      "superseded_by": "9d1f0c2a-7b3e-4f5a-8c6d-2e4b1a0f9c87",
                      "warehouse_id": "WH-1",
                      "site_id": "SIM1",
                      "location": "PATH-ZONE-A",
                      "path_id": "pick-rebin-pack",
                      "window_start": "2026-10-05T08:00:00Z",
                      "window_end": "2026-10-05T16:00:00Z"
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "analytics twin: this service's own projector acknowledges it unprojected (ADR 0023)",
              "name": "WorkloadForecastReceivedAnalytics",
              "title": "Workload forecast received (analytics stream)",
              "summary": "The analytics copy of WorkloadForecastReceived.",
              "description": "Same `type`, same `id`, same payload as the integration WorkloadForecastReceived; only\n`dataschema` differs (`urn:warehouse:warehouse-planning:analytics:WorkloadForecastReceived:v1`).\nThe projector acknowledges it without projecting it.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of WorkloadForecastReceived on the analytics topic.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.workloadforecast.WorkloadForecastReceived",
                        "x-parser-schema-id": "<anonymous-schema-186>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:analytics:WorkloadForecastReceived:v1",
                        "x-parser-schema-id": "<anonymous-schema-187>"
                      },
                      "data": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[7].payload.allOf[1].properties.data"
                    },
                    "x-parser-schema-id": "<anonymous-schema-185>"
                  }
                ],
                "x-parser-schema-id": "WorkloadForecastReceivedAnalyticsEvent"
              },
              "examples": [
                {
                  "name": "threeBuckets",
                  "summary": "Same example as the integration message, analytics dataschema.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "1c9d8e7f-6a5b-4c3d-9e2f-1a0b9c8d7e6f",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.workloadforecast.WorkloadForecastReceived",
                    "subject": "SIM1/PICK",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:analytics:WorkloadForecastReceived:v1",
                    "data": {
                      "site_id": "SIM1",
                      "path_id": "PICK",
                      "total_quantity": 12000,
                      "bucket_count": 3,
                      "received_at": "2026-10-04T21:45:10Z",
                      "version": 2
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "analytics twin: this service's own projector acknowledges it unprojected (ADR 0023)",
              "name": "LabourPlanCommittedAnalytics",
              "title": "Labour plan committed (analytics stream)",
              "summary": "The analytics copy of LabourPlanCommitted.",
              "description": "Same `type`, same `id`, same payload as the integration LabourPlanCommitted (with\n`shift_start` omitted when the plan has none); only `dataschema` differs\n(`urn:warehouse:warehouse-planning:analytics:LabourPlanCommitted:v1`). The projector\nacknowledges it without projecting it.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of LabourPlanCommitted on the analytics topic.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.labourplan.LabourPlanCommitted",
                        "x-parser-schema-id": "<anonymous-schema-189>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:analytics:LabourPlanCommitted:v1",
                        "x-parser-schema-id": "<anonymous-schema-190>"
                      },
                      "data": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[8].payload.allOf[1].properties.data"
                    },
                    "x-parser-schema-id": "<anonymous-schema-188>"
                  }
                ],
                "x-parser-schema-id": "LabourPlanCommittedAnalyticsEvent"
              },
              "examples": [
                {
                  "name": "derivedFromTheForecast",
                  "summary": "Same example as the integration message, analytics dataschema.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "2b3c4d5e-6f70-4a81-9b2c-3d4e5f607182",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.labourplan.LabourPlanCommitted",
                    "subject": "SIM1/SHIFT-AM/PICK",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:analytics:LabourPlanCommitted:v1",
                    "data": {
                      "site_id": "SIM1",
                      "shift_id": "SHIFT-AM",
                      "path_id": "PICK",
                      "planned_heads": 15,
                      "rate_units_per_hour": 112.5,
                      "hours": 7.5,
                      "installed_stations": 16,
                      "shift_start": "2026-10-05T08:00:00Z",
                      "heads_source": "forecast",
                      "version": 3
                    }
                  }
                },
                {
                  "name": "namesAScheduledShift",
                  "summary": "Same example as the integration message, analytics dataschema.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "6f1c2b7e-4c3a-4a1d-9f0b-6c2b8a7d1e33",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.labourplan.LabourPlanCommitted",
                    "subject": "SIM1/SHIFT-AM/PICK",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:analytics:LabourPlanCommitted:v1",
                    "data": {
                      "site_id": "SIM1",
                      "shift_id": "SHIFT-AM",
                      "path_id": "PICK",
                      "planned_heads": 15,
                      "rate_units_per_hour": 112.5,
                      "hours": 7.5,
                      "installed_stations": 16,
                      "shift_start": "2026-10-05T08:00:00Z",
                      "heads_source": "forecast",
                      "scheduled_shift_id": "0194f3c2-7b1a-7c3e-8a5d-1234567890ab",
                      "version": 3
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "analytics twin: this service's own projector acknowledges it unprojected (ADR 0023)",
              "name": "LabourPlanDriftDetectedAnalytics",
              "title": "Labour plan drift detected (analytics stream)",
              "summary": "The analytics copy of LabourPlanDriftDetected.",
              "description": "Same `type`, same `id`, same payload as the integration LabourPlanDriftDetected; only\n`dataschema` differs (`urn:warehouse:warehouse-planning:analytics:LabourPlanDriftDetected:v1`).\nThe projector acknowledges it without projecting it.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of LabourPlanDriftDetected on the analytics topic.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.warehouse-planning.labourplan.LabourPlanDriftDetected",
                        "x-parser-schema-id": "<anonymous-schema-192>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:warehouse-planning:analytics:LabourPlanDriftDetected:v1",
                        "x-parser-schema-id": "<anonymous-schema-193>"
                      },
                      "data": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[9].payload.allOf[1].properties.data"
                    },
                    "x-parser-schema-id": "<anonymous-schema-191>"
                  }
                ],
                "x-parser-schema-id": "LabourPlanDriftDetectedAnalyticsEvent"
              },
              "examples": [
                {
                  "name": "threeHeadsShort",
                  "summary": "Same example as the integration message, analytics dataschema.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "5f4e3d2c-1b0a-4987-8a6b-5c4d3e2f1a09",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.labourplan.LabourPlanDriftDetected",
                    "subject": "SIM1/SHIFT-AM/PICK",
                    "time": "2026-10-04T21:45:10Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:analytics:LabourPlanDriftDetected:v1",
                    "data": {
                      "site_id": "SIM1",
                      "shift_id": "SHIFT-AM",
                      "path_id": "PICK",
                      "planned_heads": 15,
                      "committed_heads": 12,
                      "drift_heads": -3
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.workforce.events": {
      "description": "workforce-management's integration topic (`LaborTopic`). This service\nconsumes it with its own consumer group (env `LABOR_CAPACITY_CONSUMER_GROUP`).\nOnly `ShiftPlanCommitted` is acted on; every other `type`, a message that is not\nCloudEvents 1.0, or an unusable payload is skipped (WARN) and its offset committed. A\nsecond, optional consumer (env `PATH_HEADCOUNT_CONSUMER_GROUP`, ADR 0031) acts only on\n`PathHeadcountSampled` and dead-letters unusable messages. A\ntransient failure is retried up to 5 attempts, then the message is published to\n`warehouse.workforce.events.dlq` (raw bytes plus `x-dlq-*` headers).\n",
      "publish": {
        "operationId": "consumeShiftPlanCommitted",
        "summary": "Consume workforce-management's ShiftPlanCommitted.",
        "description": "Consumed by this service: one message per PathPlan line becomes a\nLABOR capacity constraint. Offsets are committed only after the\neffect and its idempotency claim committed atomically.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "ShiftPlanCommitted",
              "title": "Shift plan committed (consumed)",
              "summary": "workforce-management committed a headcount split for a path.",
              "description": "CONSUMED from `warehouse.workforce.events` (producer: workforce-management;\none message per PathPlan line). Becomes a LABOR `CapacityConstraint` on the\nProcessCapacity of ProcessType = upper-case(`path_id`), location =\n`site_code`, or the deprecated `building_id` when `site_code` is absent\n(ADR 0021): rate = `planned_heads * planned_rate` (UNIT/HOUR), window =\n`[time, time + planned_hours)`. Deduped on the CloudEvents `id`.\nA line with a `shift_id` then records its committed heads (`planned_heads`)\nfor (site, `shift_id`, `path_id`) and, when a labour plan exists for that key\nand the drift is news, raises `LabourPlanDriftDetected`, in the same unit of\nwork as the claim and the LABOR constraint (ADR 0023 decision 3). `path_id` is\nmatched case-insensitively: the committed heads are keyed on its canonical\nform (trimmed, upper case), the form the labour plan is keyed on, so a line\nfor `pack` meets the plan PUT as `PACK`. A line without `shift_id` records no\ncommitted heads.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of workforce-management's ShiftPlanCommitted (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.workforce-management.shiftplan.ShiftPlanCommitted",
                        "x-parser-schema-id": "<anonymous-schema-195>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:workforce-management:events:ShiftPlanCommitted:v1",
                        "x-parser-schema-id": "<anonymous-schema-196>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Fields this service reads from one fanned-out ShiftPlanCommitted message (one per PathPlan line). A message with no site (blank site_code and building_id) or a blank path_id is skipped (WARN). The LABOR constraint is planned_heads x planned_rate UNIT per HOUR at location site_code (or building_id when site_code is absent, ADR 0021) for the window [CloudEvents time, time + planned_hours); heads, rate and hours are not range-checked here (a value the domain rejects is skipped). A line with a shift_id also records its committed heads for the labour plan drift (ADR 0023 decision 3), keyed on (site, shift_id, path_id in upper case).",
                        "required": [
                          "path_id"
                        ],
                        "properties": {
                          "site_code": {
                            "type": "string",
                            "description": "The canonical site (workforce-management's site_code); the constraint's location.",
                            "example": "BLD1",
                            "x-parser-schema-id": "<anonymous-schema-197>"
                          },
                          "building_id": {
                            "type": "string",
                            "description": "DEPRECATED twin of site_code (same value); read only when site_code is absent.",
                            "example": "BLD1",
                            "x-parser-schema-id": "<anonymous-schema-198>"
                          },
                          "shift_id": {
                            "type": "string",
                            "description": "The shift the committed heads are for; absent or blank records no committed heads.",
                            "example": "SHIFT1",
                            "x-parser-schema-id": "<anonymous-schema-199>"
                          },
                          "path_id": {
                            "type": "string",
                            "description": "Case-insensitive. Becomes the ProcessType (upper-cased) of the LABOR constraint and, trimmed and upper-cased, the path of the committed heads.",
                            "example": "pack",
                            "x-parser-schema-id": "<anonymous-schema-200>"
                          },
                          "planned_heads": {
                            "type": "integer",
                            "example": 3,
                            "x-parser-schema-id": "<anonymous-schema-201>"
                          },
                          "planned_rate": {
                            "type": "number",
                            "format": "double",
                            "example": 50,
                            "x-parser-schema-id": "<anonymous-schema-202>"
                          },
                          "planned_hours": {
                            "type": "number",
                            "format": "double",
                            "example": 8,
                            "x-parser-schema-id": "<anonymous-schema-203>"
                          }
                        },
                        "x-parser-schema-id": "ShiftPlanCommittedData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-194>"
                  }
                ],
                "x-parser-schema-id": "ShiftPlanCommittedEvent"
              },
              "examples": [
                {
                  "name": "packLine",
                  "summary": "One fanned-out line of a plan committed for site BLD1.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "9f1c2b7e-4c3a-4a1d-9f0b-6c2b8a7d1e33",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.shiftplan.ShiftPlanCommitted",
                    "subject": "BLD1/SHIFT1",
                    "time": "2026-10-04T22:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:events:ShiftPlanCommitted:v1",
                    "data": {
                      "site_code": "BLD1",
                      "building_id": "BLD1",
                      "shift_id": "SHIFT1",
                      "path_id": "pack",
                      "planned_heads": 3,
                      "planned_rate": 50,
                      "planned_hours": 8
                    }
                  }
                }
              ]
            },
            {
              "name": "PathHeadcountSampled",
              "title": "Path head count sampled",
              "summary": "Heads on one path now, as counts.",
              "description": "workforce-management ADR 0049. Carries no associate id.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of PathHeadcountSampled.",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.workforce-management.assignment.PathHeadcountSampled",
                        "x-parser-schema-id": "<anonymous-schema-205>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:workforce-management:events:PathHeadcountSampled:v1",
                        "x-parser-schema-id": "<anonymous-schema-206>"
                      },
                      "data": {
                        "type": "object",
                        "required": [
                          "site_code",
                          "path_id",
                          "working_heads",
                          "on_break_heads",
                          "observed_at",
                          "version"
                        ],
                        "properties": {
                          "site_code": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-207>"
                          },
                          "path_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-208>"
                          },
                          "working_heads": {
                            "type": "integer",
                            "x-parser-schema-id": "<anonymous-schema-209>"
                          },
                          "on_break_heads": {
                            "type": "integer",
                            "x-parser-schema-id": "<anonymous-schema-210>"
                          },
                          "observed_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-211>"
                          },
                          "version": {
                            "type": "integer",
                            "x-parser-schema-id": "<anonymous-schema-212>"
                          }
                        },
                        "x-parser-schema-id": "PathHeadcountSampledData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-204>"
                  }
                ],
                "x-parser-schema-id": "PathHeadcountSampledEvent"
              },
              "examples": [
                {
                  "name": "example",
                  "summary": "Heads on one path now, as counts.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.assignment.PathHeadcountSampled",
                    "subject": "SIM1/PICK",
                    "time": "2026-12-26T12:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:events:PathHeadcountSampled:v1",
                    "data": {
                      "site_code": "SIM1",
                      "path_id": "PICK",
                      "working_heads": 2,
                      "on_break_heads": 0,
                      "observed_at": "2026-12-26T12:00:00Z",
                      "version": 9
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.work-planning.events": {
      "description": "wes-work-planning's integration topic. Consumed only when `PATH_BACKLOG_CONSUMER_GROUP` is set\n(ADR 0031). Only `PathBacklogObserved` is acted on; every other `type` is ignored. An unusable\nmessage is published to `warehouse.work-planning.events.dlq`.\n",
      "publish": {
        "operationId": "consumePathBacklogEvents",
        "summary": "Consume wes-work-planning's PathBacklogObserved.",
        "description": "A full snapshot of one (site, path), applied only when its version is greater than the stored one.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "name": "PathBacklogObserved",
          "title": "Path backlog observed",
          "summary": "Open work of one path by cutoff.",
          "description": "wes-work-planning ADR 0060.\n",
          "contentType": "application/cloudevents+json",
          "tags": [
            {
              "name": "consumed"
            },
            {
              "name": "warehouse-planning"
            }
          ],
          "payload": {
            "description": "CloudEvents 1.0 envelope of PathBacklogObserved.",
            "allOf": [
              "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
              {
                "type": "object",
                "properties": {
                  "type": {
                    "const": "com.warehouse.wes.work-planning.workpool.PathBacklogObserved",
                    "x-parser-schema-id": "<anonymous-schema-214>"
                  },
                  "dataschema": {
                    "const": "urn:warehouse:wes-work-planning:events:PathBacklogObserved:v1",
                    "x-parser-schema-id": "<anonymous-schema-215>"
                  },
                  "data": {
                    "type": "object",
                    "required": [
                      "site_id",
                      "path_id",
                      "observed_at",
                      "version",
                      "window_seconds",
                      "completed_units",
                      "buckets"
                    ],
                    "properties": {
                      "site_id": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-216>"
                      },
                      "path_id": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-217>"
                      },
                      "observed_at": {
                        "type": "string",
                        "format": "date-time",
                        "x-parser-schema-id": "<anonymous-schema-218>"
                      },
                      "version": {
                        "type": "integer",
                        "x-parser-schema-id": "<anonymous-schema-219>"
                      },
                      "window_seconds": {
                        "type": "integer",
                        "x-parser-schema-id": "<anonymous-schema-220>"
                      },
                      "completed_units": {
                        "type": "integer",
                        "x-parser-schema-id": "<anonymous-schema-221>"
                      },
                      "buckets": {
                        "type": "array",
                        "items": {
                          "type": "object",
                          "required": [
                            "cutoff_at",
                            "pending_units",
                            "released_units"
                          ],
                          "properties": {
                            "cutoff_at": {
                              "type": "string",
                              "format": "date-time",
                              "x-parser-schema-id": "<anonymous-schema-224>"
                            },
                            "pending_units": {
                              "type": "integer",
                              "x-parser-schema-id": "<anonymous-schema-225>"
                            },
                            "released_units": {
                              "type": "integer",
                              "x-parser-schema-id": "<anonymous-schema-226>"
                            }
                          },
                          "x-parser-schema-id": "<anonymous-schema-223>"
                        },
                        "x-parser-schema-id": "<anonymous-schema-222>"
                      }
                    },
                    "x-parser-schema-id": "PathBacklogObservedData"
                  }
                },
                "x-parser-schema-id": "<anonymous-schema-213>"
              }
            ],
            "x-parser-schema-id": "PathBacklogObservedEvent"
          },
          "examples": [
            {
              "name": "example",
              "summary": "Open work of one path by cutoff.",
              "payload": {
                "specversion": "1.0",
                "id": "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f",
                "source": "/warehouse/wes-work-planning",
                "type": "com.warehouse.wes.work-planning.workpool.PathBacklogObserved",
                "subject": "SIM1/PICK",
                "time": "2026-12-26T12:00:00Z",
                "datacontenttype": "application/json",
                "dataschema": "urn:warehouse:wes-work-planning:events:PathBacklogObserved:v1",
                "data": {
                  "site_id": "SIM1",
                  "path_id": "PICK",
                  "observed_at": "2026-12-26T12:00:00Z",
                  "version": 7,
                  "window_seconds": 1800,
                  "completed_units": 40,
                  "buckets": [
                    {
                      "cutoff_at": "2026-12-26T13:00:00Z",
                      "pending_units": 100,
                      "released_units": 20
                    }
                  ]
                }
              }
            }
          ]
        }
      }
    },
    "warehouse.facility.events": {
      "description": "facility-layout's integration topic (`FacilityTopic`). This service\nconsumes it with its own consumer group (env `STORAGE_CAPACITY_CONSUMER_GROUP`).\nOnly `LocationSlotRegistered` and `LocationSlotDecommissioned` are acted on; every other\n`type`, a message that is not CloudEvents 1.0, or an unusable payload is skipped (WARN)\nand its offset committed. A transient failure is retried up to 5 attempts, then the\nmessage is published to `warehouse.facility.events.dlq` (raw bytes plus `x-dlq-*` headers).\n",
      "publish": {
        "operationId": "consumeLocationSlotEvents",
        "summary": "Consume facility-layout's location slot events.",
        "description": "Consumed by this service: storage positions (per zone + locationType) and\nwork-center stations (per zone + activity) are tallied. The consumer only\nmaintains that tally -- it registers no ProcessCapacity constraint.\nStation counts are composed with labor and the operator-declared station\nstandard at read time, and positions are a read model\n(`GET /storage-capacity`); see docs/adr/0002-station-capacity-composition.md.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "LocationSlotRegistered",
              "title": "Location slot registered (consumed)",
              "summary": "facility-layout registered a storage position or a work center.",
              "description": "CONSUMED from `warehouse.facility.events` (producer: facility-layout). Tallied\nper (zoneId, locationType) as storage positions (role Storage), or per\nzone + activity as stations (role WorkCenter). A zone belongs to the site\n(planning location) named by its zone id's first dash-separated segment.\nDeduped on the CloudEvents `id`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of facility-layout's LocationSlotRegistered (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wms.facility-layout.locationslot.LocationSlotRegistered",
                        "x-parser-schema-id": "<anonymous-schema-228>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:facility-layout:events:LocationSlotRegistered:v1",
                        "x-parser-schema-id": "<anonymous-schema-229>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Fields this service reads from LocationSlotRegistered. A message with a blank locationCode or zoneId, an unrecognized role, a Storage slot with a blank locationType or a WorkCenter slot with no activities is skipped (WARN); an already-tallied locationCode is a no-op.",
                        "required": [
                          "locationCode",
                          "zoneId"
                        ],
                        "properties": {
                          "locationCode": {
                            "type": "string",
                            "example": "A-01-01",
                            "x-parser-schema-id": "<anonymous-schema-230>"
                          },
                          "zoneId": {
                            "type": "string",
                            "example": "ZONE-A",
                            "x-parser-schema-id": "<anonymous-schema-231>"
                          },
                          "locationType": {
                            "type": "string",
                            "description": "Required (non-blank) when role is Storage or absent; not read for WorkCenter.",
                            "example": "BULK",
                            "x-parser-schema-id": "<anonymous-schema-232>"
                          },
                          "role": {
                            "type": "string",
                            "enum": [
                              "Storage",
                              "WorkCenter"
                            ],
                            "description": "Storage (default when absent or empty) tallies storage positions per locationType; WorkCenter tallies stations per activity. Any other value is skipped.",
                            "example": "Storage",
                            "x-parser-schema-id": "<anonymous-schema-233>"
                          },
                          "activities": {
                            "type": "array",
                            "description": "Required (at least one) when role is WorkCenter; each is upper-cased to form the station tally key.",
                            "items": {
                              "type": "string",
                              "x-parser-schema-id": "<anonymous-schema-235>"
                            },
                            "x-parser-schema-id": "<anonymous-schema-234>"
                          }
                        },
                        "x-parser-schema-id": "LocationSlotRegisteredData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-227>"
                  }
                ],
                "x-parser-schema-id": "LocationSlotRegisteredEvent"
              },
              "examples": [
                {
                  "name": "storageSlot",
                  "summary": "A bulk storage position registered in ZONE-A.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "5c4b3a29-1807-4f6e-8d5c-4b3a29180716",
                    "source": "/warehouse/facility-layout",
                    "type": "com.warehouse.wms.facility-layout.locationslot.LocationSlotRegistered",
                    "subject": "A-01-01",
                    "time": "2026-10-04T20:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:facility-layout:events:LocationSlotRegistered:v1",
                    "data": {
                      "locationCode": "A-01-01",
                      "zoneId": "ZONE-A",
                      "locationType": "BULK",
                      "role": "Storage"
                    }
                  }
                }
              ]
            },
            {
              "name": "LocationSlotDecommissioned",
              "title": "Location slot decommissioned (consumed)",
              "summary": "facility-layout decommissioned a position.",
              "description": "CONSUMED from `warehouse.facility.events` (producer: facility-layout).\nDecrements the tally the matching LocationSlotRegistered incremented; an\nuntracked `locationCode` is logged and ignored.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of facility-layout's LocationSlotDecommissioned (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wms.facility-layout.locationslot.LocationSlotDecommissioned",
                        "x-parser-schema-id": "<anonymous-schema-237>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:facility-layout:events:LocationSlotDecommissioned:v1",
                        "x-parser-schema-id": "<anonymous-schema-238>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Fields this service reads from LocationSlotDecommissioned.",
                        "required": [
                          "locationCode"
                        ],
                        "properties": {
                          "locationCode": {
                            "type": "string",
                            "example": "A-01-01",
                            "x-parser-schema-id": "<anonymous-schema-239>"
                          }
                        },
                        "x-parser-schema-id": "LocationSlotDecommissionedData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-236>"
                  }
                ],
                "x-parser-schema-id": "LocationSlotDecommissionedEvent"
              },
              "examples": [
                {
                  "name": "slotRemoved",
                  "summary": "Position A-01-01 decommissioned.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "2d1c0b9a-8776-4554-a332-1d0c9b8a7665",
                    "source": "/warehouse/facility-layout",
                    "type": "com.warehouse.wms.facility-layout.locationslot.LocationSlotDecommissioned",
                    "subject": "A-01-01",
                    "time": "2026-10-04T23:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:facility-layout:events:LocationSlotDecommissioned:v1",
                    "data": {
                      "locationCode": "A-01-01"
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.order-management.events": {
      "description": "order-management's integration topic (`OrderTopic`). This service consumes\nit with a STABLE consumer group read from env `DEMAND_CONSUMER_GROUP` (REQUIRED,\nno default; ADR 0016). Only\n`OrderAllocated` and `OrderPartiallyAllocated` are acted on; every other\nCloudEvents `type` -- `OrderRepromised` included -- is ignored, and a\nmessage that is not a valid CloudEvent is skipped (WARN), never blocking\nthe partition.\n",
      "publish": {
        "operationId": "consumeOrderAllocationEvents",
        "summary": "Consume order-management's order allocation events.",
        "description": "Consumed by this service into a LOCAL expected-demand read model\n(`order_demand`, one row per order id; `GET /demand`,\n`get_expected_demand`, and the default of `POST /capacity-plans`\n`assigned_demand`). An order is demand in a window [start, end) when its\n`promise_date` (the promise cutoff) is at or after start and strictly\nbefore end. Last writer wins per order id on the CloudEvents `time`\n(a later or equal time replaces, an older one is a no-op). The\nidempotency claim on the CloudEvents `id` and the upsert commit in ONE\ndatabase transaction; the offset is committed only afterwards. order-\nmanagement's events carry no quantities and no cancellations\n(OrderCancelled is analytics-topic only), so demand is counted in\nORDERS and not netted; see\ndocs/adr/0004-demand-ingestion-from-order-management.md. An order is\nattributed to the event's optional `site_id`, or to the configured\nfallback site `DEMAND_SITE_ID` when it carries none\n(docs/adr/0021-order-demand-and-labour-read-the-events-own-site.md).\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "OrderAllocated",
              "title": "Order allocated (consumed)",
              "summary": "order-management allocated every line of an order and released the eligible ones.",
              "description": "CONSUMED from `warehouse.order-management.events` (producer: order-management,\nits own `apis/asyncapi.yaml`). Upserts the order into the expected-demand read\nmodel: promise cutoff = `data.promise_date`, released lines = `len(data.lines)`,\nsite = `data.site_id`, or the configured `DEMAND_SITE_ID` when it is absent or\nblank (ADR 0021). `subject` must\nequal `data.order_id`. Deduped on the CloudEvents `id`; last writer wins per\norder on `time`. `type` =\n`com.warehouse.wes.order-management.order.OrderAllocated`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of order-management's OrderAllocated (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.order-management.order.OrderAllocated",
                        "x-parser-schema-id": "<anonymous-schema-241>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:order-management:events:OrderAllocated:v1",
                        "x-parser-schema-id": "<anonymous-schema-242>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Fields this service reads from order-management's OrderAllocated / OrderPartiallyAllocated `data` (its own AllocationData; hand-mirrored, never imported). Everything else in the payload is ignored.",
                        "required": [
                          "order_id",
                          "promise_date"
                        ],
                        "properties": {
                          "site_id": {
                            "type": "string",
                            "description": "Optional (order-management ADR 0050). The order's caller-assigned fulfillment site; the order's demand is attributed to it (surrounding space trimmed). Absent or blank means the configured fallback site DEMAND_SITE_ID (ADR 0021).",
                            "example": "WH2",
                            "x-parser-schema-id": "<anonymous-schema-243>"
                          },
                          "order_id": {
                            "type": "string",
                            "description": "Must equal the CloudEvents `subject`.",
                            "example": "ord-7c9e6679-7d5a-4b37-b2f1-93b0c4a1d8f2",
                            "x-parser-schema-id": "<anonymous-schema-244>"
                          },
                          "promise_date": {
                            "type": "string",
                            "format": "date-time",
                            "description": "The order's promise cutoff instant. The window predicate is applied to it.",
                            "example": "2026-10-05T10:00:00Z",
                            "x-parser-schema-id": "<anonymous-schema-245>"
                          },
                          "lines": {
                            "type": "array",
                            "description": "Exactly the lines released in this allocation pass (may be empty); only its length is read.",
                            "items": {
                              "type": "object",
                              "properties": {
                                "line_no": {
                                  "type": "integer",
                                  "x-parser-schema-id": "<anonymous-schema-248>"
                                }
                              },
                              "x-parser-schema-id": "<anonymous-schema-247>"
                            },
                            "x-parser-schema-id": "<anonymous-schema-246>"
                          }
                        },
                        "x-parser-schema-id": "OrderAllocationData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-240>"
                  }
                ],
                "x-parser-schema-id": "OrderAllocatedEvent"
              },
              "examples": [
                {
                  "name": "twoLineOrder",
                  "summary": "A two-line order promised for 2026-10-05T10:00Z.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "4f1c2a7e-9d31-4a6b-8f0e-6b2c1d5e7a90",
                    "source": "/warehouse/order-management",
                    "type": "com.warehouse.wes.order-management.order.OrderAllocated",
                    "subject": "ord-7c9e6679-7d5a-4b37-b2f1-93b0c4a1d8f2",
                    "time": "2026-10-04T09:15:30Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:order-management:events:OrderAllocated:v1",
                    "data": {
                      "order_id": "ord-7c9e6679-7d5a-4b37-b2f1-93b0c4a1d8f2",
                      "promise_date": "2026-10-05T10:00:00Z",
                      "lines": [
                        {
                          "line_no": 1,
                          "sku": "SKU-BOOK-0001",
                          "path_id": "pick",
                          "gift_wrap": false,
                          "fulfillment_class": "SAME_SKU_MULTI"
                        },
                        {
                          "line_no": 2,
                          "sku": "SKU-BOOK-0002",
                          "path_id": "pick",
                          "gift_wrap": true,
                          "fulfillment_class": "SAME_SKU_MULTI"
                        }
                      ]
                    }
                  }
                }
              ]
            },
            {
              "name": "OrderPartiallyAllocated",
              "title": "Order partially allocated (consumed)",
              "summary": "Some lines of a partial-shipment order were allocated and released, some backordered.",
              "description": "CONSUMED from `warehouse.order-management.events`. Same payload shape and the\nsame effect as OrderAllocated (`data.lines` carries exactly the lines released\nin that pass); a later OrderAllocated for the same order replaces it. `type` =\n`com.warehouse.wes.order-management.order.OrderPartiallyAllocated`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of order-management's OrderPartiallyAllocated (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.order-management.order.OrderPartiallyAllocated",
                        "x-parser-schema-id": "<anonymous-schema-250>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:order-management:events:OrderPartiallyAllocated:v1",
                        "x-parser-schema-id": "<anonymous-schema-251>"
                      },
                      "data": "$ref:$.channels.warehouse.order-management.events.publish.message.oneOf[0].payload.allOf[1].properties.data"
                    },
                    "x-parser-schema-id": "<anonymous-schema-249>"
                  }
                ],
                "x-parser-schema-id": "OrderPartiallyAllocatedEvent"
              }
            }
          ]
        }
      }
    },
    "warehouse.dock-scheduling.events": {
      "description": "dock-scheduling's integration topic (`DockSchedulingTopic`, key = appointment id for\nappointment events). This service consumes it with a STABLE consumer group read from\nenv `DOCK_APPOINTMENT_CONSUMER_GROUP` (REQUIRED, no default; ADR 0016/0020). Only\n`DockAppointmentBooked`, `DockAppointmentRescheduled`, `DockAppointmentCancelled` and\n`DockAppointmentNoShow` are acted on, dispatched on the FULL `type` string; every other\n`type` on the topic (door calendar events, and the retired\n`com.warehouse.wms.inbound-receiving.dockappointment.*` types) is ignored. The\nanalytics-only appointment events (checked-in, door reassigned, completed, at risk) are\npublished to the producer's analytics topic and never reach this one. A message that is\nnot CloudEvents 1.0, or a known type with an unusable payload, is published to\n`warehouse.dock-scheduling.events.dlq` (raw bytes plus `x-dlq-*` headers).\n\nThe previous source, inbound-receiving's `warehouse.inbound-receiving.events` and the\nenv `INBOUND_DEMAND_CONSUMER_GROUP`, is retired by ADR 0020: setting that variable is a\nboot error naming `DOCK_APPOINTMENT_CONSUMER_GROUP`.\n",
      "publish": {
        "operationId": "consumeDockAppointmentEvents",
        "summary": "Consume dock-scheduling's dock appointment events.",
        "description": "Consumed by this service into a LOCAL inbound-demand read model\n(`inbound_appointments`, one row per appointment id; `GET /inbound-demand`,\n`get_inbound_demand`, the inbound figures on a capacity plan). Only INBOUND\nappointments (`data.direction`) are demand; OUTBOUND ones are stored and never\ncounted. An appointment is demand in a window [start, end) when it is BOOKED and its\ndoor window STARTS at or after start and strictly before end. A Rescheduled moves the\nwindow; a Cancelled and a NoShow remove the demand (both are terminal on the\nproducer). Each appointment is attributed to the `data.site_id` of its events (a\nfacility-layout siteCode): there is no configured site on this path.\n\nOrdering: every event carries the aggregate `data.version` (starts at 1, +1 per\naccepted change). The state (status, window, version) changes only when the event's\nversion is GREATER than the stored one, so a redelivery, a duplicate or an older event\nchanges nothing. The booking facts only a Booked carries (direction, ASN count) are\nfilled in whenever they arrive, so a Cancelled or Rescheduled that arrives before its\nBooked is stored as a partial row (a tombstone) that the Booked then completes\nwithout resurrecting it or moving the window back. Rows written by the retired\ninbound-receiving source are INBOUND at version 0, so any dock-scheduling event for\nthe same appointment id supersedes them.\n\nThe idempotency claim on the CloudEvents `id` and the upsert commit in ONE database\ntransaction; the offset is committed only afterwards. This consumer raises no event\nof its own. The labour minutes are NOT in the event: they come from the\noperator-declared inbound labour standard. See\ndocs/adr/0017-inbound-labour-demand-and-observed-capacity-feedback.md and\ndocs/adr/0020-inbound-demand-from-dock-scheduling.md.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "DockAppointmentBooked",
              "title": "Dock appointment booked (consumed)",
              "summary": "dock-scheduling booked a door window for a carrier.",
              "description": "CONSUMED from `warehouse.dock-scheduling.events` (producer: dock-scheduling; the data\nis the superset contract of the yard-management plan). Stores the appointment in the\nlocal inbound-demand read model (`inbound_appointments`, one row per\n`data.appointment_id`): site = `data.site_id`, direction, door window start/end and ASN\ncount = `len(data.asn_numbers)`. `subject` must equal `data.appointment_id`.\nVersion-guarded: the window and status are written only when `data.version` is greater\nthan the stored version; the direction and ASN count are filled in when the row lacks\nthem. Deduped on the CloudEvents `id`. `type` =\n`com.warehouse.wms.dock-scheduling.dockappointment.DockAppointmentBooked`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of dock-scheduling's DockAppointmentBooked (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wms.dock-scheduling.dockappointment.DockAppointmentBooked",
                        "x-parser-schema-id": "<anonymous-schema-253>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:dock-scheduling:events:DockAppointmentBooked:v1",
                        "x-parser-schema-id": "<anonymous-schema-254>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Fields this service reads from dock-scheduling's DockAppointmentBooked `data` (hand-mirrored, never imported). door_code, carrier, carrier_scac, cpt_id, shipment_refs, expected_seal_number and provenance are ignored.",
                        "required": [
                          "appointment_id",
                          "site_id",
                          "direction",
                          "window_start",
                          "window_end",
                          "asn_numbers",
                          "version"
                        ],
                        "properties": {
                          "appointment_id": {
                            "type": "string",
                            "description": "Must equal the CloudEvents `subject`.",
                            "x-parser-schema-id": "<anonymous-schema-255>"
                          },
                          "site_id": {
                            "type": "string",
                            "description": "The facility-layout siteCode the demand is attributed to.",
                            "x-parser-schema-id": "<anonymous-schema-256>"
                          },
                          "direction": {
                            "type": "string",
                            "enum": [
                              "INBOUND",
                              "OUTBOUND"
                            ],
                            "description": "Only INBOUND appointments are demand.",
                            "x-parser-schema-id": "<anonymous-schema-257>"
                          },
                          "window_start": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Door window start; the window predicate (ADR 0003) is applied to it.",
                            "x-parser-schema-id": "<anonymous-schema-258>"
                          },
                          "window_end": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Must be after window_start.",
                            "x-parser-schema-id": "<anonymous-schema-259>"
                          },
                          "asn_numbers": {
                            "type": "array",
                            "description": "Only its length is read (the ASN count that `minutes_per_asn` multiplies); at least one for an INBOUND booking, empty for an OUTBOUND one.",
                            "items": {
                              "type": "string",
                              "x-parser-schema-id": "<anonymous-schema-261>"
                            },
                            "x-parser-schema-id": "<anonymous-schema-260>"
                          },
                          "version": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "The aggregate version; the ordering key.",
                            "x-parser-schema-id": "<anonymous-schema-262>"
                          }
                        },
                        "x-parser-schema-id": "DockAppointmentBookedData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-252>"
                  }
                ],
                "x-parser-schema-id": "DockAppointmentBookedEvent"
              },
              "examples": [
                {
                  "name": "booked",
                  "summary": "A two-hour window at an inbound door covering one ASN.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "4a8c2e91-5b3d-4c7f-a012-9e6d1b8f3c25",
                    "source": "/warehouse/dock-scheduling",
                    "type": "com.warehouse.wms.dock-scheduling.dockappointment.DockAppointmentBooked",
                    "subject": "appt-123e4567-e89b-12d3-a456-426614174000",
                    "time": "2026-10-08T12:05:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:dock-scheduling:events:DockAppointmentBooked:v1",
                    "data": {
                      "appointment_id": "appt-123e4567-e89b-12d3-a456-426614174000",
                      "site_id": "WH1",
                      "direction": "INBOUND",
                      "door_code": "WH1-DOCK-IN-01",
                      "carrier": "Example Freight",
                      "carrier_scac": "EXFT",
                      "window_start": "2026-10-09T08:00:00Z",
                      "window_end": "2026-10-09T10:00:00Z",
                      "asn_numbers": [
                        "ASN-1001"
                      ],
                      "cpt_id": null,
                      "shipment_refs": [],
                      "expected_seal_number": null,
                      "provenance": "native",
                      "version": 1
                    }
                  }
                }
              ]
            },
            {
              "name": "DockAppointmentRescheduled",
              "title": "Dock appointment rescheduled (consumed)",
              "summary": "dock-scheduling moved a booked appointment to another door window.",
              "description": "CONSUMED from `warehouse.dock-scheduling.events`. Moves the appointment's demand to\n`data.window_start` / `data.window_end` (the previous window and the door are\nignored) when `data.version` is greater than the stored version. Carries no direction\nand no ASNs: arriving before its Booked it is stored as a partial row that is not\ndemand until the Booked supplies the direction. `type` =\n`com.warehouse.wms.dock-scheduling.dockappointment.DockAppointmentRescheduled`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of dock-scheduling's DockAppointmentRescheduled (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wms.dock-scheduling.dockappointment.DockAppointmentRescheduled",
                        "x-parser-schema-id": "<anonymous-schema-264>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:dock-scheduling:events:DockAppointmentRescheduled:v1",
                        "x-parser-schema-id": "<anonymous-schema-265>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Fields this service reads from dock-scheduling's DockAppointmentRescheduled `data`. door_code, previous_window_start and previous_window_end are ignored.",
                        "required": [
                          "appointment_id",
                          "site_id",
                          "window_start",
                          "window_end",
                          "version"
                        ],
                        "properties": {
                          "appointment_id": {
                            "type": "string",
                            "description": "Must equal the CloudEvents `subject`.",
                            "x-parser-schema-id": "<anonymous-schema-266>"
                          },
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-267>"
                          },
                          "window_start": {
                            "type": "string",
                            "format": "date-time",
                            "description": "The new door window start.",
                            "x-parser-schema-id": "<anonymous-schema-268>"
                          },
                          "window_end": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Must be after window_start.",
                            "x-parser-schema-id": "<anonymous-schema-269>"
                          },
                          "version": {
                            "type": "integer",
                            "minimum": 1,
                            "x-parser-schema-id": "<anonymous-schema-270>"
                          }
                        },
                        "x-parser-schema-id": "DockAppointmentRescheduledData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-263>"
                  }
                ],
                "x-parser-schema-id": "DockAppointmentRescheduledEvent"
              },
              "examples": [
                {
                  "name": "rescheduled",
                  "summary": "Moved to the afternoon window of the same day.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "c3d5e7f9-2a4b-4c6d-8e0f-1a2b3c4d5e6f",
                    "source": "/warehouse/dock-scheduling",
                    "type": "com.warehouse.wms.dock-scheduling.dockappointment.DockAppointmentRescheduled",
                    "subject": "appt-123e4567-e89b-12d3-a456-426614174000",
                    "time": "2026-10-08T15:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:dock-scheduling:events:DockAppointmentRescheduled:v1",
                    "data": {
                      "appointment_id": "appt-123e4567-e89b-12d3-a456-426614174000",
                      "site_id": "WH1",
                      "door_code": "WH1-DOCK-IN-02",
                      "window_start": "2026-10-09T13:00:00Z",
                      "window_end": "2026-10-09T15:00:00Z",
                      "previous_window_start": "2026-10-09T08:00:00Z",
                      "previous_window_end": "2026-10-09T10:00:00Z",
                      "version": 2
                    }
                  }
                }
              ]
            },
            {
              "name": "DockAppointmentCancelled",
              "title": "Dock appointment cancelled (consumed)",
              "summary": "dock-scheduling cancelled a booked appointment.",
              "description": "CONSUMED from `warehouse.dock-scheduling.events`. Removes the appointment's demand:\nthe row flips to CANCELLED and stops counting (terminal on the producer). A Cancelled\nthat arrives BEFORE its Booked is stored as a tombstone (no window) that no Booked of\nan older version can resurrect. Idempotent: a redelivered `id` or a version that is not\ngreater than the stored one is a no-op. `type` =\n`com.warehouse.wms.dock-scheduling.dockappointment.DockAppointmentCancelled`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of dock-scheduling's DockAppointmentCancelled (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wms.dock-scheduling.dockappointment.DockAppointmentCancelled",
                        "x-parser-schema-id": "<anonymous-schema-272>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:dock-scheduling:events:DockAppointmentCancelled:v1",
                        "x-parser-schema-id": "<anonymous-schema-273>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Fields this service reads from dock-scheduling's DockAppointmentCancelled `data`. door_code and reason are ignored.",
                        "required": [
                          "appointment_id",
                          "site_id",
                          "version"
                        ],
                        "properties": {
                          "appointment_id": {
                            "type": "string",
                            "description": "Must equal the CloudEvents `subject`.",
                            "x-parser-schema-id": "<anonymous-schema-274>"
                          },
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-275>"
                          },
                          "version": {
                            "type": "integer",
                            "minimum": 1,
                            "x-parser-schema-id": "<anonymous-schema-276>"
                          }
                        },
                        "x-parser-schema-id": "DockAppointmentCancelledData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-271>"
                  }
                ],
                "x-parser-schema-id": "DockAppointmentCancelledEvent"
              },
              "examples": [
                {
                  "name": "cancelled",
                  "summary": "Cancelled at the carrier's request.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "b2c4d6e8-1f3a-4b5c-9d7e-8f0a1b2c3d4e",
                    "source": "/warehouse/dock-scheduling",
                    "type": "com.warehouse.wms.dock-scheduling.dockappointment.DockAppointmentCancelled",
                    "subject": "appt-123e4567-e89b-12d3-a456-426614174000",
                    "time": "2026-10-08T18:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:dock-scheduling:events:DockAppointmentCancelled:v1",
                    "data": {
                      "appointment_id": "appt-123e4567-e89b-12d3-a456-426614174000",
                      "site_id": "WH1",
                      "door_code": "WH1-DOCK-IN-01",
                      "reason": "CARRIER_REQUEST",
                      "version": 2
                    }
                  }
                }
              ]
            },
            {
              "name": "DockAppointmentNoShow",
              "title": "Dock appointment no-show (consumed)",
              "summary": "dock-scheduling marked a booked appointment as not shown.",
              "description": "CONSUMED from `warehouse.dock-scheduling.events`. Removes the appointment's demand\nexactly like a Cancelled (the row flips to NO_SHOW; terminal on the producer: a late\ncarrier needs a new booking). Carries the direction, so even a NoShow that arrives\nbefore its Booked is stored with a known direction. `type` =\n`com.warehouse.wms.dock-scheduling.dockappointment.DockAppointmentNoShow`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of dock-scheduling's DockAppointmentNoShow (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wms.dock-scheduling.dockappointment.DockAppointmentNoShow",
                        "x-parser-schema-id": "<anonymous-schema-278>"
                      },
                      "dataschema": {
                        "const": "urn:warehouse:dock-scheduling:events:DockAppointmentNoShow:v1",
                        "x-parser-schema-id": "<anonymous-schema-279>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Fields this service reads from dock-scheduling's DockAppointmentNoShow `data`. door_code, carrier_scac and window_end are ignored.",
                        "required": [
                          "appointment_id",
                          "site_id",
                          "direction",
                          "version"
                        ],
                        "properties": {
                          "appointment_id": {
                            "type": "string",
                            "description": "Must equal the CloudEvents `subject`.",
                            "x-parser-schema-id": "<anonymous-schema-280>"
                          },
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-281>"
                          },
                          "direction": {
                            "type": "string",
                            "enum": [
                              "INBOUND",
                              "OUTBOUND"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-282>"
                          },
                          "version": {
                            "type": "integer",
                            "minimum": 1,
                            "x-parser-schema-id": "<anonymous-schema-283>"
                          }
                        },
                        "x-parser-schema-id": "DockAppointmentNoShowData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-277>"
                  }
                ],
                "x-parser-schema-id": "DockAppointmentNoShowEvent"
              },
              "examples": [
                {
                  "name": "no-show",
                  "summary": "The carrier did not arrive within the no-show grace.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "d4e6f8a0-3b5c-4d7e-9f1a-2b3c4d5e6f70",
                    "source": "/warehouse/dock-scheduling",
                    "type": "com.warehouse.wms.dock-scheduling.dockappointment.DockAppointmentNoShow",
                    "subject": "appt-123e4567-e89b-12d3-a456-426614174000",
                    "time": "2026-10-09T11:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:dock-scheduling:events:DockAppointmentNoShow:v1",
                    "data": {
                      "appointment_id": "appt-123e4567-e89b-12d3-a456-426614174000",
                      "site_id": "WH1",
                      "door_code": "WH1-DOCK-IN-01",
                      "direction": "INBOUND",
                      "carrier_scac": "EXFT",
                      "window_end": "2026-10-09T10:00:00Z",
                      "version": 2
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.fulfillment.events": {
      "description": "fulfillment-execution's integration topic (`FulfillmentTopic`, key = task id). This\nservice consumes it with a STABLE consumer group read from env\n`OBSERVED_CAPACITY_CONSUMER_GROUP` (REQUIRED, no default; ADR 0016/0017). Only\n`TaskCompleted` is acted on; every other `type` is ignored. A message that is not\nCloudEvents 1.0, or a TaskCompleted without `task_id`/`task_type`, is published to\n`warehouse.fulfillment.events.dlq` (raw bytes plus `x-dlq-*` headers).\n",
      "publish": {
        "operationId": "consumeTaskCompletedEvents",
        "summary": "Consume fulfillment-execution's TaskCompleted.",
        "description": "Consumed by this service into a LOCAL observed-capacity read model\n(`observed_capacity`, one row per location + process type + minute; additive).\nThe location is the event's optional `data.site_id` (surrounding space trimmed), or the\nconfigured fallback site `DEMAND_SITE_ID` when it is absent or blank (ADR 0028, which\nsupersedes ADR 0017 decision 3 for completions; rows written before it stay under the\nfallback site and are not rewritten).\nIt feeds the ADVISORY planned-versus-observed variance\n(`GET /capacity-plans/{id}/variance`, `get_capacity_plan_variance`); it never\nchanges a planned capacity and never republishes a plan. The idempotency claim on\nthe CloudEvents `id` and the upsert commit in ONE transaction, so a redelivered\nevent adds nothing. See\ndocs/adr/0017-inbound-labour-demand-and-observed-capacity-feedback.md.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "name": "TaskCompleted",
          "title": "Task completed (consumed)",
          "summary": "fulfillment-execution reports that a station completed a task.",
          "description": "CONSUMED from `warehouse.fulfillment.events` (producer: fulfillment-execution, its own\n`apis/asyncapi.yaml`). Adds the completion to the local `observed_capacity` read model:\none row per (location, process_type = upper-cased `data.task_type`, minute of the\nCloudEvents `time`) with the task count and the duration total. Site = the configured\n`DEMAND_SITE_ID`. The idempotency claim on the CloudEvents `id` and the additive upsert\ncommit in ONE transaction, so a redelivered `id` adds nothing. A completion without\n`task_type` or `task_id` is dead-lettered. Only the fields below are read; the\nenrichment fields fulfillment-execution adds (`work_unit_id`, `associate_id`,\nrelocation fields) are ignored. `type` =\n`com.warehouse.wes.fulfillment-execution.task.TaskCompleted`.\n",
          "contentType": "application/cloudevents+json",
          "tags": [
            {
              "name": "consumed"
            },
            {
              "name": "warehouse-planning"
            }
          ],
          "payload": {
            "description": "CloudEvents 1.0 envelope of fulfillment-execution's TaskCompleted (consumed).",
            "allOf": [
              "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
              {
                "type": "object",
                "properties": {
                  "type": {
                    "const": "com.warehouse.wes.fulfillment-execution.task.TaskCompleted",
                    "x-parser-schema-id": "<anonymous-schema-285>"
                  },
                  "dataschema": {
                    "const": "urn:warehouse:fulfillment-execution:events:TaskCompleted:v1",
                    "x-parser-schema-id": "<anonymous-schema-286>"
                  },
                  "data": {
                    "type": "object",
                    "description": "Fields this service reads from fulfillment-execution's TaskCompleted `data` (hand-mirrored, never imported). Everything else is ignored.",
                    "required": [
                      "task_id",
                      "task_type"
                    ],
                    "properties": {
                      "task_id": {
                        "type": "string",
                        "description": "Must equal the CloudEvents `subject`; a mismatch or a blank value is dead-lettered.",
                        "x-parser-schema-id": "<anonymous-schema-287>"
                      },
                      "site_id": {
                        "type": "string",
                        "description": "Optional. The site the task's work was done at (fulfillment-execution's ADR 0070; omitted when the producer knows no site). The completion is attributed to it (surrounding space trimmed); when it is absent, null or blank the configured fallback `DEMAND_SITE_ID` is used (ADR 0028). A capacity plan sees the completion only when its `location` equals this code.",
                        "example": "WH1",
                        "x-parser-schema-id": "<anonymous-schema-288>"
                      },
                      "task_type": {
                        "type": "string",
                        "description": "The process step (PICK, PACK, ...); upper-cased to form the read model's process_type.",
                        "example": "PICK",
                        "x-parser-schema-id": "<anonymous-schema-289>"
                      },
                      "duration_seconds": {
                        "type": "integer",
                        "format": "int64",
                        "minimum": 0,
                        "description": "Optional; completions without it count as tasks but do not contribute to the mean duration.",
                        "x-parser-schema-id": "<anonymous-schema-290>"
                      }
                    },
                    "x-parser-schema-id": "TaskCompletedData"
                  }
                },
                "x-parser-schema-id": "<anonymous-schema-284>"
              }
            ],
            "x-parser-schema-id": "TaskCompletedEvent"
          },
          "examples": [
            {
              "name": "pickCompleted",
              "summary": "A PICK task completed after 245 s.",
              "payload": {
                "specversion": "1.0",
                "id": "a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
                "source": "/warehouse/fulfillment-execution",
                "type": "com.warehouse.wes.fulfillment-execution.task.TaskCompleted",
                "subject": "task-7c9e6679",
                "time": "2026-10-05T09:14:30Z",
                "datacontenttype": "application/json",
                "dataschema": "urn:warehouse:fulfillment-execution:events:TaskCompleted:v1",
                "data": {
                  "task_id": "task-7c9e6679",
                  "task_type": "PICK",
                  "duration_seconds": 245
                }
              }
            }
          ]
        }
      }
    },
    "warehouse.labor-performance.events": {
      "description": "labor-performance's integration topic (`LaborPerformanceTopic`; the standard events are\nkeyed by task type, labor-performance ADR 0038). This service consumes it with a STABLE consumer group read from\nenv `LABOR_STANDARD_CONSUMER_GROUP` (REQUIRED, no default; ADR 0016/0022). Only the\nfull types `com.warehouse.wes.labor-performance.standard.LaborStandardDefined` and\n`...standard.LaborStandardRevised` are acted on; every other `type`\n(`TaskPerformanceRecorded`, ...) is ignored. A message that is not CloudEvents 1.0, or\na standard without `standard_id`/`task_type`/`effective_from`/event `time`, with\n`expected_seconds <= 0`, a negative `travel_component_seconds` or an unknown\n`handling_unit`, is published to `warehouse.labor-performance.events.dlq` (raw bytes\nplus `x-dlq-*` headers).\n",
      "publish": {
        "operationId": "consumeLaborStandardEvents",
        "summary": "Consume labor-performance's LaborStandardDefined / LaborStandardRevised.",
        "description": "Consumed by this service into a LOCAL copy of the engineered labour standards\n(`labor_standards`, one row per `standard_id`; additive). The copy stores facts, not\na current value: a redelivered or replayed `standard_id` changes nothing, and the\nstandard that applies to a plan of site S, task type T and window W is resolved at\nREAD time among task-type-only rows (`handling_unit` absent) with\n`effective_from <= W.start`: S's own `site_code` over a site-less row, then the latest\n`effective_from`, then the latest event `time`. The idempotency claim on the\nCloudEvents `id` and the write commit in ONE transaction. See\ndocs/adr/0022-labour-standards-from-labor-performance.md.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "LaborStandardDefined",
              "title": "Labour standard defined (consumed)",
              "summary": "labor-performance defined an engineered labour standard for a task type.",
              "description": "CONSUMED from `warehouse.labor-performance.events` (producer: labor-performance, its own\n`apis/asyncapi.yaml`, ADR 0038: the same payload as its analytics copy). Recorded in the\nlocal `labor_standards` copy under `standard_id`; `as_of` = the CloudEvents `time`.\n`site_code` absent = every site. A standard with a `handling_unit` is stored but not\nused to price a plan (plan demand has no handling-unit split). `type` =\n`com.warehouse.wes.labor-performance.standard.LaborStandardDefined`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of labor-performance's LaborStandardDefined (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.labor-performance.standard.LaborStandardDefined",
                        "x-parser-schema-id": "<anonymous-schema-292>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Fields this service reads from labor-performance's LaborStandardDefined / LaborStandardRevised `data` (hand-mirrored, never imported; docs/adr/0022 decision 2). Everything else (previous_expected_seconds, team_lift_threshold_g, team_lift_expected_seconds) is ignored.",
                        "required": [
                          "standard_id",
                          "task_type",
                          "expected_seconds",
                          "effective_from"
                        ],
                        "properties": {
                          "standard_id": {
                            "type": "string",
                            "description": "labor-performance's standard id; one row per id in the local copy, the same id again changes nothing.",
                            "x-parser-schema-id": "<anonymous-schema-293>"
                          },
                          "task_type": {
                            "type": "string",
                            "description": "The task type the standard measures (PICK, PACK, SLAM on the producer); it names the plan step of the same process type.",
                            "example": "PACK",
                            "x-parser-schema-id": "<anonymous-schema-294>"
                          },
                          "expected_seconds": {
                            "type": "integer",
                            "format": "int64",
                            "minimum": 1,
                            "description": "Engineered seconds per task; 0 or negative is dead-lettered.",
                            "x-parser-schema-id": "<anonymous-schema-295>"
                          },
                          "travel_component_seconds": {
                            "type": "integer",
                            "format": "int64",
                            "minimum": 0,
                            "description": "Optional part of expected_seconds attributed to travel; stored, not used to price a plan.",
                            "x-parser-schema-id": "<anonymous-schema-296>"
                          },
                          "handling_unit": {
                            "type": "string",
                            "enum": [
                              "EACH",
                              "CASE",
                              "PALLET"
                            ],
                            "description": "Optional; absent = a task-type-only standard, the only kind that prices a plan step.",
                            "x-parser-schema-id": "<anonymous-schema-297>"
                          },
                          "site_code": {
                            "type": "string",
                            "description": "Optional (labor-performance ADR 0038); a facility-layout site code. Absent = every site.",
                            "example": "SIM1",
                            "x-parser-schema-id": "<anonymous-schema-298>"
                          },
                          "effective_from": {
                            "type": "string",
                            "format": "date-time",
                            "description": "When the standard came into force (RFC 3339).",
                            "x-parser-schema-id": "<anonymous-schema-299>"
                          }
                        },
                        "x-parser-schema-id": "LaborStandardData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-291>"
                  }
                ],
                "x-parser-schema-id": "LaborStandardDefinedEvent"
              },
              "examples": [
                {
                  "name": "packStandardDefined",
                  "summary": "A fleet-wide PACK standard of 90 s per task.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "4d1f6a3e-2b7c-4c5d-9e8f-1a2b3c4d5e6f",
                    "source": "/warehouse/labor-performance",
                    "type": "com.warehouse.wes.labor-performance.standard.LaborStandardDefined",
                    "subject": "std-pack-1",
                    "time": "2026-10-01T00:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:labor-performance:events:LaborStandardDefined:v1",
                    "data": {
                      "standard_id": "std-pack-1",
                      "task_type": "PACK",
                      "expected_seconds": 90,
                      "travel_component_seconds": 15,
                      "effective_from": "2026-10-01T00:00:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "LaborStandardRevised",
              "title": "Labour standard revised (consumed)",
              "summary": "labor-performance revised a labour standard (a new record under a new standard_id).",
              "description": "CONSUMED from `warehouse.labor-performance.events`. A revision closes the prior record in\nlabor-performance and opens a new one, so it is recorded like a definition: a new row,\nand the latest `effective_from` before a plan's window start is the standard in force.\n`previous_expected_seconds` and the team-lift fields are ignored. `type` =\n`com.warehouse.wes.labor-performance.standard.LaborStandardRevised`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of labor-performance's LaborStandardRevised (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.labor-performance.standard.LaborStandardRevised",
                        "x-parser-schema-id": "<anonymous-schema-301>"
                      },
                      "data": "$ref:$.channels.warehouse.labor-performance.events.publish.message.oneOf[0].payload.allOf[1].properties.data"
                    },
                    "x-parser-schema-id": "<anonymous-schema-300>"
                  }
                ],
                "x-parser-schema-id": "LaborStandardRevisedEvent"
              },
              "examples": [
                {
                  "name": "pickStandardRevisedForASite",
                  "summary": "SIM1's own PICK standard revised to 12 s per task.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "8a7b6c5d-4e3f-4a2b-9c1d-0e9f8a7b6c5d",
                    "source": "/warehouse/labor-performance",
                    "type": "com.warehouse.wes.labor-performance.standard.LaborStandardRevised",
                    "subject": "std-pick-sim1-2",
                    "time": "2026-10-02T06:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:labor-performance:events:LaborStandardRevised:v1",
                    "data": {
                      "standard_id": "std-pick-sim1-2",
                      "task_type": "PICK",
                      "expected_seconds": 12,
                      "previous_expected_seconds": 14,
                      "site_code": "SIM1",
                      "effective_from": "2026-10-02T06:00:00Z"
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.process-path-management.events": {
      "description": "process-path-management's integration topic (`ProcessPathManagementTopic`; the flow events\nare keyed by `flow_id`, its ADR 0042). This service consumes it with a STABLE consumer\ngroup read from env `PROCESS_FLOW_CONSUMER_GROUP` (REQUIRED, no default; ADR 0016/0025).\nOnly the full types `com.warehouse.wes.process-path-management.processflow.ProcessFlowDefined`,\n`...processflow.ProcessFlowRevised` and `...processflow.ProcessFlowRetired` are acted on;\nevery other `type` (`ProcessPathCreated`, `ProcessPathUpdated`, `ProcessPathDeactivated`,\n`CPTScheduleChanged`) is acknowledged and ignored. A message that is not CloudEvents 1.0,\nor a flow without `flow_id`, without stages, with a stage without `path_id` or with a\n`process_type` outside PICK, REBIN, PACK, SLAM, DISPATCH, ARRIVAL, RELOCATE, REPLENISH,\na `status` other than ACTIVE or RETIRED, a `version` below 1 or no event `time`, is\npublished to `warehouse.process-path-management.events.dlq` (raw bytes plus `x-dlq-*`\nheaders) and never applied.\n",
      "publish": {
        "operationId": "consumeProcessFlowEvents",
        "summary": "Consume process-path-management's ProcessFlowDefined / ProcessFlowRevised / ProcessFlowRetired.",
        "description": "Consumed by this service into a LOCAL copy of the process flows (`process_flows`, one\nrow per `flow_id`; additive). Each message is the full state of the flow; it is applied\nONLY when its `version` is greater than the stored one (equal or lower is acknowledged\nand changes nothing; a first message of any of the three types for an unknown flow is\nstored, a Retired one as a RETIRED row). The idempotency claim on the CloudEvents `id`\nand the write commit in ONE transaction. See\ndocs/adr/0025-process-flows-from-process-path-management.md.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "ProcessFlowDefined",
              "title": "Process flow defined (consumed)",
              "summary": "process-path-management defined a process flow (version 1).",
              "description": "CONSUMED from `warehouse.process-path-management.events` (producer: process-path-management,\nits own `apis/asyncapi.yaml`, ADR 0042). The FULL state of the flow at its version; applied to\nthe local `process_flows` copy only when `version` is greater than the stored one (a first\nmessage for an unknown flow is stored). `type` =\n`com.warehouse.wes.process-path-management.processflow.ProcessFlowDefined`, `subject` and Kafka\nkey = `flow_id`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of process-path-management's ProcessFlowDefined (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.process-path-management.processflow.ProcessFlowDefined",
                        "x-parser-schema-id": "<anonymous-schema-303>"
                      },
                      "data": {
                        "type": "object",
                        "description": "The FULL state of one process flow at one version, as this service reads it from process-path-management's ProcessFlowDefined / ProcessFlowRevised / ProcessFlowRetired `data` (hand-mirrored, never imported; docs/adr/0025 decision 1). Applied only when `version` is greater than the stored one.",
                        "required": [
                          "flow_id",
                          "name",
                          "stages",
                          "status",
                          "version"
                        ],
                        "properties": {
                          "flow_id": {
                            "type": "string",
                            "description": "The flow's identity, also the `path_id` plans and path-capacity reads use.",
                            "example": "single-unit",
                            "x-parser-schema-id": "<anonymous-schema-304>"
                          },
                          "name": {
                            "type": "string",
                            "example": "Single unit",
                            "x-parser-schema-id": "<anonymous-schema-305>"
                          },
                          "stages": {
                            "type": "array",
                            "minItems": 1,
                            "description": "The ordered stages; the array order IS the flow's order and the steps of a plan.",
                            "items": {
                              "type": "object",
                              "required": [
                                "path_id",
                                "process_type"
                              ],
                              "properties": {
                                "path_id": {
                                  "type": "string",
                                  "example": "PICK",
                                  "x-parser-schema-id": "<anonymous-schema-308>"
                                },
                                "process_type": {
                                  "type": "string",
                                  "enum": [
                                    "PICK",
                                    "REBIN",
                                    "PACK",
                                    "SLAM",
                                    "DISPATCH",
                                    "ARRIVAL",
                                    "RELOCATE",
                                    "REPLENISH"
                                  ],
                                  "description": "A value outside the closed set is dead-lettered and never applied.",
                                  "x-parser-schema-id": "<anonymous-schema-309>"
                                }
                              },
                              "x-parser-schema-id": "<anonymous-schema-307>"
                            },
                            "x-parser-schema-id": "<anonymous-schema-306>"
                          },
                          "status": {
                            "type": "string",
                            "enum": [
                              "ACTIVE",
                              "RETIRED"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-310>"
                          },
                          "version": {
                            "type": "integer",
                            "format": "int64",
                            "minimum": 1,
                            "x-parser-schema-id": "<anonymous-schema-311>"
                          }
                        },
                        "x-parser-schema-id": "ProcessFlowData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-302>"
                  }
                ],
                "x-parser-schema-id": "ProcessFlowDefinedEvent"
              },
              "examples": [
                {
                  "name": "singleUnitDefined",
                  "summary": "The flow single-unit at version 1.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7a1e5c32-6b04-4d58-9e3f-2c8d1f0a4b66",
                    "source": "/warehouse/process-path-management",
                    "type": "com.warehouse.wes.process-path-management.processflow.ProcessFlowDefined",
                    "subject": "single-unit",
                    "time": "2026-11-20T08:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:process-path-management:events:ProcessFlowDefined:v1",
                    "data": {
                      "flow_id": "single-unit",
                      "name": "Single unit",
                      "stages": [
                        {
                          "path_id": "PICK",
                          "process_type": "PICK"
                        },
                        {
                          "path_id": "PACK",
                          "process_type": "PACK"
                        }
                      ],
                      "status": "ACTIVE",
                      "version": 1
                    }
                  }
                }
              ]
            },
            {
              "name": "ProcessFlowRevised",
              "title": "Process flow revised (consumed)",
              "summary": "process-path-management revised a process flow, or republished it at its start.",
              "description": "CONSUMED from `warehouse.process-path-management.events`. The FULL new state at the next\nversion; also the producer's startup republish of every ACTIVE flow at its CURRENT version,\nwhich a caught-up copy ignores (equal version) and a fresh one learns. `type` =\n`com.warehouse.wes.process-path-management.processflow.ProcessFlowRevised`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of process-path-management's ProcessFlowRevised (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.process-path-management.processflow.ProcessFlowRevised",
                        "x-parser-schema-id": "<anonymous-schema-313>"
                      },
                      "data": "$ref:$.channels.warehouse.process-path-management.events.publish.message.oneOf[0].payload.allOf[1].properties.data"
                    },
                    "x-parser-schema-id": "<anonymous-schema-312>"
                  }
                ],
                "x-parser-schema-id": "ProcessFlowRevisedEvent"
              },
              "examples": [
                {
                  "name": "singleUnitRevised",
                  "summary": "The flow single-unit at version 2, a REBIN stage added.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7a1e5c32-6b04-4d58-9e3f-2c8d1f0a4b67",
                    "source": "/warehouse/process-path-management",
                    "type": "com.warehouse.wes.process-path-management.processflow.ProcessFlowRevised",
                    "subject": "single-unit",
                    "time": "2026-11-20T08:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:process-path-management:events:ProcessFlowRevised:v1",
                    "data": {
                      "flow_id": "single-unit",
                      "name": "Single unit",
                      "stages": [
                        {
                          "path_id": "PICK",
                          "process_type": "PICK"
                        },
                        {
                          "path_id": "REBIN",
                          "process_type": "REBIN"
                        },
                        {
                          "path_id": "PACK",
                          "process_type": "PACK"
                        }
                      ],
                      "status": "ACTIVE",
                      "version": 2
                    }
                  }
                }
              ]
            },
            {
              "name": "ProcessFlowRetired",
              "title": "Process flow retired (consumed)",
              "summary": "process-path-management retired a process flow.",
              "description": "CONSUMED from `warehouse.process-path-management.events`. The FULL state with status RETIRED\nat the next version. A RETIRED flow does not resolve a path id: the locally declared path of\nthat id, if any, is used. `type` =\n`com.warehouse.wes.process-path-management.processflow.ProcessFlowRetired`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of process-path-management's ProcessFlowRetired (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wes.process-path-management.processflow.ProcessFlowRetired",
                        "x-parser-schema-id": "<anonymous-schema-315>"
                      },
                      "data": "$ref:$.channels.warehouse.process-path-management.events.publish.message.oneOf[0].payload.allOf[1].properties.data"
                    },
                    "x-parser-schema-id": "<anonymous-schema-314>"
                  }
                ],
                "x-parser-schema-id": "ProcessFlowRetiredEvent"
              },
              "examples": [
                {
                  "name": "singleUnitRetired",
                  "summary": "The flow single-unit at version 3.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7a1e5c32-6b04-4d58-9e3f-2c8d1f0a4b68",
                    "source": "/warehouse/process-path-management",
                    "type": "com.warehouse.wes.process-path-management.processflow.ProcessFlowRetired",
                    "subject": "single-unit",
                    "time": "2026-11-20T09:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:process-path-management:events:ProcessFlowRetired:v1",
                    "data": {
                      "flow_id": "single-unit",
                      "name": "Single unit",
                      "stages": [
                        {
                          "path_id": "PICK",
                          "process_type": "PICK"
                        },
                        {
                          "path_id": "REBIN",
                          "process_type": "REBIN"
                        },
                        {
                          "path_id": "PACK",
                          "process_type": "PACK"
                        }
                      ],
                      "status": "RETIRED",
                      "version": 3
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.workforce-scheduling.events": {
      "description": "workforce-scheduling's integration topic (`WorkforceSchedulingTopic`; the shift events are keyed\nby `scheduled_shift_id`, its ADR 0009). This service consumes it with a STABLE consumer group\nread from env `SCHEDULED_SHIFT_CONSUMER_GROUP` (REQUIRED, no default in the binary; ADR 0016/0029).\nOnly the full types `com.warehouse.wms.workforce-scheduling.shift.ShiftScheduled` and\n`...shift.ShiftCancelled` are acted on; every other `type` (`QualificationGranted`,\n`QualificationRevoked`, and any later or `.v2` type) is acknowledged and ignored. A message that\nis not CloudEvents 1.0, or a shift without `scheduled_shift_id`, `site`, `shift_code` or event\n`time`, a `shift_date` that is not YYYY-MM-DD, a `version` below 1, a `starts_at` or `ends_at`\nthat is not RFC 3339 (a ShiftScheduled), or a window that does not end after it starts, is\npublished to `warehouse.workforce-scheduling.events.dlq` (raw bytes plus `x-dlq-*` headers) and\nnever applied. The topic must exist before the first sync: a group consumer started before its\ntopic exists is never assigned its partitions.\n",
      "publish": {
        "operationId": "consumeShiftEvents",
        "summary": "Consume workforce-scheduling's ShiftScheduled / ShiftCancelled.",
        "description": "Consumed by this service into a LOCAL copy of the scheduled shifts (`scheduled_shifts`, one\nrow per `scheduled_shift_id`; additive). Each ShiftScheduled is the full current state of the\nshift at its `version`; it replaces the stored row ONLY when that version is HIGHER (equal or\nlower is acknowledged and changes nothing). A ShiftCancelled replaces a lower version and holds\nno window; one that arrives first is stored as a tombstone, which refuses every ShiftScheduled\nof a lower or equal version. The idempotency claim on the CloudEvents `id` and the write commit\nin ONE transaction. See docs/adr/0029-the-scheduled-shift-owns-the-shift-window.md.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "ShiftScheduled",
              "title": "Shift scheduled (consumed)",
              "summary": "workforce-scheduling scheduled a shift, or its window or breaks changed.",
              "description": "CONSUMED from `warehouse.workforce-scheduling.events` (producer: workforce-scheduling, its own\n`apis/asyncapi.yaml`, ADR 0005 and ADR 0009). The FULL current state of the shift at its\n`version`; a reschedule raises it again with the new window. Applied to the local\n`scheduled_shifts` copy only when `version` is HIGHER than the stored one. `type` =\n`com.warehouse.wms.workforce-scheduling.shift.ShiftScheduled`, `subject` and Kafka key =\n`scheduled_shift_id`. Only the window is read; the breaks and the pattern version are not.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of workforce-scheduling's ShiftScheduled (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wms.workforce-scheduling.shift.ShiftScheduled",
                        "x-parser-schema-id": "<anonymous-schema-317>"
                      },
                      "data": {
                        "type": "object",
                        "description": "The full current state of one scheduled shift, as this service reads it from workforce-scheduling's ShiftScheduled `data` (hand-mirrored, never imported; docs/adr/0029). The breaks and the pattern version are not read. Applied only when `version` is higher than the stored one.",
                        "required": [
                          "scheduled_shift_id",
                          "site",
                          "shift_date",
                          "shift_code",
                          "starts_at",
                          "ends_at",
                          "version"
                        ],
                        "properties": {
                          "scheduled_shift_id": {
                            "type": "string",
                            "minLength": 1,
                            "example": "0194f3c2-7b1a-7c3e-8a5d-1234567890ab",
                            "x-parser-schema-id": "<anonymous-schema-318>"
                          },
                          "site": {
                            "type": "string",
                            "minLength": 1,
                            "example": "WH1",
                            "x-parser-schema-id": "<anonymous-schema-319>"
                          },
                          "shift_date": {
                            "type": "string",
                            "format": "date",
                            "description": "The local date of the shift at the site (YYYY-MM-DD).",
                            "x-parser-schema-id": "<anonymous-schema-320>"
                          },
                          "shift_code": {
                            "type": "string",
                            "minLength": 1,
                            "description": "The shift pattern code (the legacy shift_id vocabulary).",
                            "example": "NIGHT",
                            "x-parser-schema-id": "<anonymous-schema-321>"
                          },
                          "starts_at": {
                            "type": "string",
                            "format": "date-time",
                            "description": "RFC 3339 with the offset the shift stores; held as an instant.",
                            "x-parser-schema-id": "<anonymous-schema-322>"
                          },
                          "ends_at": {
                            "type": "string",
                            "format": "date-time",
                            "description": "RFC 3339; must be after starts_at (else dead-lettered).",
                            "x-parser-schema-id": "<anonymous-schema-323>"
                          },
                          "version": {
                            "type": "integer",
                            "format": "int64",
                            "minimum": 1,
                            "x-parser-schema-id": "<anonymous-schema-324>"
                          }
                        },
                        "x-parser-schema-id": "ShiftScheduledData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-316>"
                  }
                ],
                "x-parser-schema-id": "ShiftScheduledEvent"
              },
              "examples": [
                {
                  "name": "scheduled",
                  "summary": "A night shift at version 1, 22:00 to 06:00 at -03:00.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "9f7c2a1e-4b3d-4c5a-8e6f-1a2b3c4d5e01",
                    "source": "/warehouse/workforce-scheduling",
                    "type": "com.warehouse.wms.workforce-scheduling.shift.ShiftScheduled",
                    "subject": "0194f3c2-7b1a-7c3e-8a5d-1234567890ab",
                    "time": "2026-12-01T12:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-scheduling:events:ShiftScheduled:v1",
                    "data": {
                      "scheduled_shift_id": "0194f3c2-7b1a-7c3e-8a5d-1234567890ab",
                      "site": "WH1",
                      "shift_date": "2026-12-21",
                      "shift_code": "NIGHT",
                      "starts_at": "2026-12-21T22:00:00-03:00",
                      "ends_at": "2026-12-22T06:00:00-03:00",
                      "breaks": [
                        {
                          "offset_minutes": 240,
                          "minutes": 30,
                          "paid": true
                        }
                      ],
                      "pattern_version": 1,
                      "version": 1
                    }
                  }
                },
                {
                  "name": "rescheduled",
                  "summary": "The same shift moved an hour later, at version 2.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "9f7c2a1e-4b3d-4c5a-8e6f-1a2b3c4d5e02",
                    "source": "/warehouse/workforce-scheduling",
                    "type": "com.warehouse.wms.workforce-scheduling.shift.ShiftScheduled",
                    "subject": "0194f3c2-7b1a-7c3e-8a5d-1234567890ab",
                    "time": "2026-12-01T13:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-scheduling:events:ShiftScheduled:v1",
                    "data": {
                      "scheduled_shift_id": "0194f3c2-7b1a-7c3e-8a5d-1234567890ab",
                      "site": "WH1",
                      "shift_date": "2026-12-21",
                      "shift_code": "NIGHT",
                      "starts_at": "2026-12-21T23:00:00-03:00",
                      "ends_at": "2026-12-22T07:00:00-03:00",
                      "breaks": [],
                      "pattern_version": 1,
                      "version": 2
                    }
                  }
                }
              ]
            },
            {
              "name": "ShiftCancelled",
              "title": "Shift cancelled (consumed)",
              "summary": "workforce-scheduling cancelled a shift.",
              "description": "CONSUMED from `warehouse.workforce-scheduling.events`. Terminal for the shift (no\nhigher-versioned ShiftScheduled follows it), carrying the site, the date, the code and the\n`version` so that a copy that never saw the shift keeps a tombstone and refuses a lower or\nequal ShiftScheduled. It holds no window. `type` =\n`com.warehouse.wms.workforce-scheduling.shift.ShiftCancelled`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                },
                {
                  "name": "warehouse-planning"
                }
              ],
              "payload": {
                "description": "CloudEvents 1.0 envelope of workforce-scheduling's ShiftCancelled (consumed).",
                "allOf": [
                  "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "type": {
                        "const": "com.warehouse.wms.workforce-scheduling.shift.ShiftCancelled",
                        "x-parser-schema-id": "<anonymous-schema-326>"
                      },
                      "data": {
                        "type": "object",
                        "description": "A scheduled shift was cancelled, as this service reads it from workforce-scheduling's ShiftCancelled `data` (docs/adr/0029). Holds no window; kept as a tombstone when the shift was never seen.",
                        "required": [
                          "scheduled_shift_id",
                          "site",
                          "shift_date",
                          "shift_code",
                          "version"
                        ],
                        "properties": {
                          "scheduled_shift_id": {
                            "type": "string",
                            "minLength": 1,
                            "x-parser-schema-id": "<anonymous-schema-327>"
                          },
                          "site": {
                            "type": "string",
                            "minLength": 1,
                            "x-parser-schema-id": "<anonymous-schema-328>"
                          },
                          "shift_date": {
                            "type": "string",
                            "format": "date",
                            "x-parser-schema-id": "<anonymous-schema-329>"
                          },
                          "shift_code": {
                            "type": "string",
                            "minLength": 1,
                            "x-parser-schema-id": "<anonymous-schema-330>"
                          },
                          "reason_code": {
                            "type": "string",
                            "description": "A code, never free text.",
                            "example": "SITE_CLOSED",
                            "x-parser-schema-id": "<anonymous-schema-331>"
                          },
                          "version": {
                            "type": "integer",
                            "format": "int64",
                            "minimum": 1,
                            "x-parser-schema-id": "<anonymous-schema-332>"
                          }
                        },
                        "x-parser-schema-id": "ShiftCancelledData"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-325>"
                  }
                ],
                "x-parser-schema-id": "ShiftCancelledEvent"
              },
              "examples": [
                {
                  "name": "cancelled",
                  "summary": "The shift cancelled at version 3.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "9f7c2a1e-4b3d-4c5a-8e6f-1a2b3c4d5e03",
                    "source": "/warehouse/workforce-scheduling",
                    "type": "com.warehouse.wms.workforce-scheduling.shift.ShiftCancelled",
                    "subject": "0194f3c2-7b1a-7c3e-8a5d-1234567890ab",
                    "time": "2026-12-01T14:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-scheduling:events:ShiftCancelled:v1",
                    "data": {
                      "scheduled_shift_id": "0194f3c2-7b1a-7c3e-8a5d-1234567890ab",
                      "site": "WH1",
                      "shift_date": "2026-12-21",
                      "shift_code": "NIGHT",
                      "reason_code": "SITE_CLOSED",
                      "version": 3
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    }
  },
  "components": {
    "messages": {
      "CapacityPlanCreated": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0]",
      "CapacityPlanPublished": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[1]",
      "CapacityShortageDetected": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[2]",
      "BottleneckDetected": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[3]",
      "CapacityPlanSuperseded": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[4]",
      "ProcessCapacityRegistered": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[5]",
      "ProcessCapacityChanged": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[6]",
      "CapacityPlanCreatedAnalytics": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[0]",
      "CapacityPlanPublishedAnalytics": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[1]",
      "CapacityShortageDetectedAnalytics": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[2]",
      "BottleneckDetectedAnalytics": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[3]",
      "CapacityPlanSupersededAnalytics": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[4]",
      "WorkloadForecastReceived": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[7]",
      "LabourPlanCommitted": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[8]",
      "LabourPlanDriftDetected": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[9]",
      "PathProjectionUpdated": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[10]",
      "CutoffAtRisk": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[11]",
      "CutoffRiskCleared": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[12]",
      "PathBacklogObserved": "$ref:$.channels.warehouse.work-planning.events.publish.message",
      "PathHeadcountSampled": "$ref:$.channels.warehouse.workforce.events.publish.message.oneOf[1]",
      "WorkloadForecastReceivedAnalytics": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[5]",
      "LabourPlanCommittedAnalytics": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[6]",
      "LabourPlanDriftDetectedAnalytics": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[7]",
      "ShiftPlanCommitted": "$ref:$.channels.warehouse.workforce.events.publish.message.oneOf[0]",
      "OrderAllocated": "$ref:$.channels.warehouse.order-management.events.publish.message.oneOf[0]",
      "OrderPartiallyAllocated": "$ref:$.channels.warehouse.order-management.events.publish.message.oneOf[1]",
      "LocationSlotRegistered": "$ref:$.channels.warehouse.facility.events.publish.message.oneOf[0]",
      "LocationSlotDecommissioned": "$ref:$.channels.warehouse.facility.events.publish.message.oneOf[1]",
      "DockAppointmentBooked": "$ref:$.channels.warehouse.dock-scheduling.events.publish.message.oneOf[0]",
      "DockAppointmentRescheduled": "$ref:$.channels.warehouse.dock-scheduling.events.publish.message.oneOf[1]",
      "DockAppointmentCancelled": "$ref:$.channels.warehouse.dock-scheduling.events.publish.message.oneOf[2]",
      "DockAppointmentNoShow": "$ref:$.channels.warehouse.dock-scheduling.events.publish.message.oneOf[3]",
      "TaskCompleted": "$ref:$.channels.warehouse.fulfillment.events.publish.message",
      "LaborStandardDefined": "$ref:$.channels.warehouse.labor-performance.events.publish.message.oneOf[0]",
      "LaborStandardRevised": "$ref:$.channels.warehouse.labor-performance.events.publish.message.oneOf[1]",
      "ProcessFlowDefined": "$ref:$.channels.warehouse.process-path-management.events.publish.message.oneOf[0]",
      "ProcessFlowRevised": "$ref:$.channels.warehouse.process-path-management.events.publish.message.oneOf[1]",
      "ProcessFlowRetired": "$ref:$.channels.warehouse.process-path-management.events.publish.message.oneOf[2]",
      "ShiftScheduled": "$ref:$.channels.warehouse.workforce-scheduling.events.publish.message.oneOf[0]",
      "ShiftCancelled": "$ref:$.channels.warehouse.workforce-scheduling.events.publish.message.oneOf[1]"
    },
    "schemas": {
      "CloudEventEnvelope": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[0]",
      "CapacityPlanCreatedData": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload.allOf[1].properties.data",
      "ProcessCapacityRegisteredEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[5].payload",
      "ProcessCapacityRegisteredData": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[5].payload.allOf[1].properties.data",
      "ProcessCapacityChangedEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[6].payload",
      "ProcessCapacityChangedData": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[6].payload.allOf[1].properties.data",
      "CapacityPlanPublishedData": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[1].payload.allOf[1].properties.data",
      "CapacityShortageDetectedData": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[2].payload.allOf[1].properties.data",
      "BottleneckDetectedData": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[3].payload.allOf[1].properties.data",
      "CapacityPlanSupersededData": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[4].payload.allOf[1].properties.data",
      "CapacityPlanSupersededEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[4].payload",
      "CapacityPlanSupersededAnalyticsEvent": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[4].payload",
      "CapacityPlanCreatedEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload",
      "CapacityPlanPublishedEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[1].payload",
      "CapacityPlanCreatedAnalyticsEvent": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[0].payload",
      "CapacityPlanPublishedAnalyticsData": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[1].payload.allOf[1].properties.data",
      "CapacityPlanPublishedAnalyticsEvent": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[1].payload",
      "CapacityShortageDetectedAnalyticsEvent": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[2].payload",
      "BottleneckDetectedAnalyticsEvent": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[3].payload",
      "CapacityShortageDetectedEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[2].payload",
      "BottleneckDetectedEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[3].payload",
      "WorkloadForecastReceivedData": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[7].payload.allOf[1].properties.data",
      "LabourPlanCommittedData": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[8].payload.allOf[1].properties.data",
      "LabourPlanDriftDetectedData": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[9].payload.allOf[1].properties.data",
      "PathProjectionUpdatedData": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[10].payload.allOf[1].properties.data",
      "PathProjectionUpdatedEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[10].payload",
      "CutoffAtRiskData": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[11].payload.allOf[1].properties.data",
      "CutoffAtRiskEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[11].payload",
      "CutoffRiskClearedData": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[12].payload.allOf[1].properties.data",
      "CutoffRiskClearedEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[12].payload",
      "PathBacklogObservedData": "$ref:$.channels.warehouse.work-planning.events.publish.message.payload.allOf[1].properties.data",
      "PathBacklogObservedEvent": "$ref:$.channels.warehouse.work-planning.events.publish.message.payload",
      "PathHeadcountSampledData": "$ref:$.channels.warehouse.workforce.events.publish.message.oneOf[1].payload.allOf[1].properties.data",
      "PathHeadcountSampledEvent": "$ref:$.channels.warehouse.workforce.events.publish.message.oneOf[1].payload",
      "WorkloadForecastReceivedEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[7].payload",
      "LabourPlanCommittedEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[8].payload",
      "LabourPlanDriftDetectedEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[9].payload",
      "WorkloadForecastReceivedAnalyticsEvent": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[5].payload",
      "LabourPlanCommittedAnalyticsEvent": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[6].payload",
      "LabourPlanDriftDetectedAnalyticsEvent": "$ref:$.channels.warehouse.warehouse-planning.analytics.subscribe.message.oneOf[7].payload",
      "ShiftPlanCommittedData": "$ref:$.channels.warehouse.workforce.events.publish.message.oneOf[0].payload.allOf[1].properties.data",
      "LocationSlotRegisteredData": "$ref:$.channels.warehouse.facility.events.publish.message.oneOf[0].payload.allOf[1].properties.data",
      "LocationSlotDecommissionedData": "$ref:$.channels.warehouse.facility.events.publish.message.oneOf[1].payload.allOf[1].properties.data",
      "ShiftPlanCommittedEvent": "$ref:$.channels.warehouse.workforce.events.publish.message.oneOf[0].payload",
      "LocationSlotRegisteredEvent": "$ref:$.channels.warehouse.facility.events.publish.message.oneOf[0].payload",
      "LocationSlotDecommissionedEvent": "$ref:$.channels.warehouse.facility.events.publish.message.oneOf[1].payload",
      "OrderAllocationData": "$ref:$.channels.warehouse.order-management.events.publish.message.oneOf[0].payload.allOf[1].properties.data",
      "OrderAllocatedEvent": "$ref:$.channels.warehouse.order-management.events.publish.message.oneOf[0].payload",
      "OrderPartiallyAllocatedEvent": "$ref:$.channels.warehouse.order-management.events.publish.message.oneOf[1].payload",
      "DockAppointmentBookedData": "$ref:$.channels.warehouse.dock-scheduling.events.publish.message.oneOf[0].payload.allOf[1].properties.data",
      "DockAppointmentBookedEvent": "$ref:$.channels.warehouse.dock-scheduling.events.publish.message.oneOf[0].payload",
      "DockAppointmentRescheduledData": "$ref:$.channels.warehouse.dock-scheduling.events.publish.message.oneOf[1].payload.allOf[1].properties.data",
      "DockAppointmentRescheduledEvent": "$ref:$.channels.warehouse.dock-scheduling.events.publish.message.oneOf[1].payload",
      "DockAppointmentCancelledData": "$ref:$.channels.warehouse.dock-scheduling.events.publish.message.oneOf[2].payload.allOf[1].properties.data",
      "DockAppointmentCancelledEvent": "$ref:$.channels.warehouse.dock-scheduling.events.publish.message.oneOf[2].payload",
      "DockAppointmentNoShowData": "$ref:$.channels.warehouse.dock-scheduling.events.publish.message.oneOf[3].payload.allOf[1].properties.data",
      "DockAppointmentNoShowEvent": "$ref:$.channels.warehouse.dock-scheduling.events.publish.message.oneOf[3].payload",
      "TaskCompletedData": "$ref:$.channels.warehouse.fulfillment.events.publish.message.payload.allOf[1].properties.data",
      "TaskCompletedEvent": "$ref:$.channels.warehouse.fulfillment.events.publish.message.payload",
      "LaborStandardData": "$ref:$.channels.warehouse.labor-performance.events.publish.message.oneOf[0].payload.allOf[1].properties.data",
      "LaborStandardDefinedEvent": "$ref:$.channels.warehouse.labor-performance.events.publish.message.oneOf[0].payload",
      "LaborStandardRevisedEvent": "$ref:$.channels.warehouse.labor-performance.events.publish.message.oneOf[1].payload",
      "ProcessFlowData": "$ref:$.channels.warehouse.process-path-management.events.publish.message.oneOf[0].payload.allOf[1].properties.data",
      "ShiftScheduledData": "$ref:$.channels.warehouse.workforce-scheduling.events.publish.message.oneOf[0].payload.allOf[1].properties.data",
      "ShiftCancelledData": "$ref:$.channels.warehouse.workforce-scheduling.events.publish.message.oneOf[1].payload.allOf[1].properties.data",
      "ShiftScheduledEvent": "$ref:$.channels.warehouse.workforce-scheduling.events.publish.message.oneOf[0].payload",
      "ShiftCancelledEvent": "$ref:$.channels.warehouse.workforce-scheduling.events.publish.message.oneOf[1].payload",
      "ProcessFlowDefinedEvent": "$ref:$.channels.warehouse.process-path-management.events.publish.message.oneOf[0].payload",
      "ProcessFlowRevisedEvent": "$ref:$.channels.warehouse.process-path-management.events.publish.message.oneOf[1].payload",
      "ProcessFlowRetiredEvent": "$ref:$.channels.warehouse.process-path-management.events.publish.message.oneOf[2].payload"
    }
  },
  "x-parser-spec-parsed": true,
  "x-parser-api-version": 3,
  "x-parser-spec-stringified": true
};
    const config = {"show":{"sidebar":true},"sidebar":{"showOperations":"byDefault"}};
    const appRoot = document.getElementById('root');
    AsyncApiStandalone.render(
        { schema, config, }, appRoot
    );
  