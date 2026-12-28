
    const schema = {
  "asyncapi": "2.6.0",
  "info": {
    "title": "Workforce Management Events",
    "version": "1.0.0",
    "description": "Domain-event catalog for **Workforce Management**, a Supporting bounded\ncontext in the WES (Warehouse Execution Systems) subdomain. It owns \"who\nis on shift, on which process path, at what rate; direct vs indirect\nhours\" — the shift-start planning horizon (a human commits a split of\nheadcount across paths) plus intra-shift assignment tracking (moving\nassociates between paths as backlogs deviate). It stops at the path\nboundary: it never links an associate to a specific task, and it never\ndecides a rebalance — it makes the labor picture legible and enforces its\ninvariants.\n\nThree aggregates raise the events documented here:\n\n- `AssociateShift` (package `internal/domain/associate`) — roster entry:\n  who is on, their certifications, their break state, their logged hours.\n  Raises `AssociateShiftStarted`, `AssociateCertified`,\n  `AssociateBreakStarted`, `AssociateBreakEnded`, `AssociateShiftEnded`.\n- `ShiftPlan` (package `internal/domain/shiftplan`) — the committed split\n  of headcount across paths for one site's shift (`siteCode`; `buildingId`\n  is its deprecated alias, ADR 0035), made of `PathPlan`\n  lines. Raises `ShiftPlanProposed`, `ShiftPlanCommitted` and the\n  staffing-gap flag `PathUnderstaffed`.\n- `LaborAssignment` (package `internal/domain/assignment`) — one\n  associate on one path for an interval, with exactly one ACTIVE\n  assignment per associate at a time. Raises `LaborAssigned` and\n  `LaborReassigned`.\n\n**Envelope (mandatory).** Every Kafka message this service produces or\nconsumes is a CloudEvents 1.0 event in *structured content mode*\n(ADR-0026, superseding the envelope half of ADR-0004): the Kafka message\nvalue is the JSON event format, content type\n`application/cloudevents+json`, and every message carries the Kafka header\n`content-type: application/cloudevents+json; charset=UTF-8` alongside the\nW3C `traceparent`/`tracestate` headers. All of `specversion` (`1.0`),\n`id`, `source` (`/warehouse/workforce-management`), `type`, `subject`,\n`time`, `datacontenttype` (`application/json`) and `dataschema` are\nREQUIRED; the bounded context's own payload sits under `data`. There is\nno flat envelope and no envelope toggle.\n\n**Type naming convention.** The CloudEvents `type` attribute is\nreverse-DNS dotted and follows the exact shape\n`com.warehouse.<subdomain>.<bounded-context>.<entity>.<EventName>`, all\nlowercase except the final PascalCase event name. For this context the\nsubdomain is `wes` and the bounded context is `workforce-management`, so\nfor example a committed shift plan is published as\n`com.warehouse.wes.workforce-management.shiftplan.ShiftPlanCommitted`.\nThe `entity` segment is the aggregate that raises the event —\n`associate`, `shiftplan` or `assignment`. `PathUnderstaffed` uses\n`shiftplan`, since the gap is measured against a committed `ShiftPlan`'s\nplanned heads. A breaking payload change gets a new `.v2` type and a new\n`dataschema` version, never a mutation of the old one.\n\n**dataschema.** `urn:warehouse:workforce-management:<stream>:<EventName>:v1`\nwhere `<stream>` is `events` for `warehouse.workforce.events` and\n`analytics` for `warehouse.workforce.analytics`. The same occurrence keeps\nthe same `type` on both topics; `dataschema` names the payload shape.\n\n**Subject.** The aggregate instance id: the associate id for\n`associate`/`assignment` events, the path id for `PathUnderstaffed` and\n`ShiftPlanProposed`, and the ShiftPlan aggregate id\n`<buildingId>/<shiftId>` for `ShiftPlanCommitted` (the same value as the\nintegration message's Kafka key). The first segment of that id IS the site\ncode (ADR 0035): the subject and the Kafka key are unchanged by the\nsiteCode convergence, so no consumer's partitioning or ordering moves.\n\n**siteCode / buildingId (ADR 0035).** The ShiftPlan key has one canonical\nname, `siteCode` (the facility-layout Site code), and one deprecated alias,\n`buildingId`, with the SAME value. `ShiftPlanProposed` and\n`ShiftPlanCommitted` (v1, both topics where published) therefore carry\n`site_code` next to the unchanged, now deprecated, `building_id`. The\nchange is additive: no `.v2`, nothing removed, `site_code` is not\n`required` in the schema because messages produced before the addition lack\nit. Removing `building_id` is a future breaking change with its own ADR.\n\n**Which events leave the process on which topic.** The integration topic\n`warehouse.workforce.events` carries `ShiftPlanCommitted`, fanned out into\none message per `PathPlan` line, and (ADR 0046, additive) the two attendance\nevents `AssociateShiftStarted` and `AssociateShiftEnded`, one message each,\nand (ADR 0049, additive, off by default) `PathHeadcountSampled`, head counts\nper site and path. Nothing else is on it. Every other event in this catalog is\npublished to the internal analytics topic\n`warehouse.workforce.analytics` (consumed by this service's own analytics\nprojector, ADR-0010). Each message below pins its exact `type` and\n`dataschema` and documents the payload actually on the wire.\n",
    "contact": {
      "name": "Workforce Management — claudioed",
      "url": "https://github.com/claudioed/workforce-management",
      "email": "claudioed.oliveira@gmail.com"
    },
    "license": {
      "name": "Apache 2.0",
      "url": "https://www.apache.org/licenses/LICENSE-2.0"
    }
  },
  "tags": [
    {
      "name": "workforce-management",
      "description": "The Workforce Management bounded context (WES subdomain) — headcount\nplanning per shift and intra-shift labor assignment tracking.\n"
    },
    {
      "name": "associate",
      "description": "Events raised by the `AssociateShift` aggregate — roster membership,\ncertifications and break state for one associate on one shift.\n"
    },
    {
      "name": "shiftplan",
      "description": "Events raised by the `ShiftPlan` aggregate — proposed and committed\nheadcount splits across process paths, and the understaffing flag\nderived from a committed plan.\n"
    },
    {
      "name": "assignment",
      "description": "Events raised by the `LaborAssignment` aggregate — an associate placed\non a path for an interval, and moves between paths.\n"
    }
  ],
  "servers": {
    "production": {
      "url": "kafka.warehouse-systems.internal:9092",
      "protocol": "kafka",
      "description": "Shared warehouse-systems Kafka cluster. Workforce Management publishes\nits outbound domain events here; downstream bounded contexts (Work\nPlanning) consume from the same cluster.\n"
    }
  },
  "defaultContentType": "application/cloudevents+json",
  "channels": {
    "warehouse.workforce.events": {
      "description": "The single outbound topic for this bounded context, matching the\n`Topic` constant in `internal/adapters/outbound/kafka/publisher.go`\n(`warehouse.workforce.events`). Messages are CloudEvents 1.0\nstructured-mode JSON with the `content-type:\napplication/cloudevents+json; charset=UTF-8` Kafka header. Consumers\nmust dispatch on the full `type`, ignore unknown `type` values, and\ndedupe on `id`.\n",
      "subscribe": {
        "operationId": "consumeWorkforceEvents",
        "summary": "Consume Workforce Management domain events.",
        "description": "Subscribe to the Workforce Management domain-event stream. Every\nmessage is a CloudEvents 1.0 structured-mode event; route on the full\n`type` context attribute, which follows\n`com.warehouse.wes.workforce-management.<entity>.<EventName>`.\n\nTwo kinds of message are published to this topic: `ShiftPlanCommitted`,\nfanned out into one message per `PathPlan` line of the committed plan,\neach with its own unique `id`; and the attendance events\n`AssociateShiftStarted` and `AssociateShiftEnded`, one message each,\nkeyed by the associate id (ADR 0046); and, when the sampler is on,\n`PathHeadcountSampled`, keyed `<siteCode>/<pathId>` (ADR 0049); and, when\nmove recommendations are on, `LabourMoveRecommended`, keyed\n`<siteCode>/<shiftId>` (ADR 0049). The remaining messages listed\nhere are published to the analytics topic only — see each message's\ndescription.\n",
        "tags": [
          {
            "name": "workforce-management"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "ShiftPlanCommitted",
              "title": "Shift plan committed",
              "summary": "A human committed a headcount split across process paths for a site's shift.",
              "description": "Raised by the `ShiftPlan` aggregate when a human commits the split of\nheadcount across process paths for one site's shift. The commit\nis validated in the domain: `plannedHeads(path)` must not exceed\n`installedStations(path)`, and planned hours must fit the shift's max\nhours.\n\n**Published to `warehouse.workforce.events`.** This is the only\nplan event on the integration topic (the attendance events\n`AssociateShiftStarted` and `AssociateShiftEnded` share it, ADR 0046);\nwes-work-planning dispatches on its exact `type`. The adapter loads the committed\nplan through the `ShiftPlanRepo` and **fans the single domain event\nout into one Kafka message per `PathPlan` line** — a plan committed\nwith three path lines produces three messages on\n`warehouse.workforce.events`, each carrying that one line's\n`path_id`, `planned_heads`, `planned_rate` and `planned_hours`\nalongside the plan's `site_code` (canonical) and `building_id`\n(deprecated, same value) and `shift_id`. Consumers must\ntherefore expect N messages per commit, not one, and must not assume\na message carries the whole plan. Every line message has its own\nunique CloudEvents `id` (minted once and persisted with the outbox\nrow, so a redelivery repeats it); `subject` is the ShiftPlan aggregate\nid `<buildingId>/<shiftId>`, identical to the Kafka key.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "shiftplan"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "ShiftPlanCommitted CloudEvent",
                "description": "CloudEvent for one `PathPlan` line of a committed\n`ShiftPlan`. The `data` fields mirror exactly what the Kafka\npublisher emits per line.\n",
                "allOf": [
                  {
                    "type": "object",
                    "title": "CloudEvents 1.0 context attributes",
                    "description": "The CloudEvents 1.0 structured-mode context attributes shared by\nevery message (ADR-0026). Every attribute is REQUIRED. Each event\nschema below composes this base with an `allOf` and pins its own\n`type` const and `dataschema` const.\n",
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
                        "description": "CloudEvents specification version. Always \"1.0\" on this channel.",
                        "enum": [
                          "1.0"
                        ],
                        "x-parser-schema-id": "<anonymous-schema-1>"
                      },
                      "id": {
                        "type": "string",
                        "format": "uuid",
                        "description": "Unique identifier of this event occurrence, a UUID v4 minted once\nby the publisher and persisted with the outbox row, so a\nredelivery carries the same id. `(source, id)` is the consumer\nidempotency key.\n",
                        "x-parser-schema-id": "<anonymous-schema-2>"
                      },
                      "source": {
                        "type": "string",
                        "format": "uri-reference",
                        "description": "The producing context. Always \"/warehouse/workforce-management\".",
                        "enum": [
                          "/warehouse/workforce-management"
                        ],
                        "x-parser-schema-id": "<anonymous-schema-3>"
                      },
                      "type": {
                        "type": "string",
                        "description": "Reverse-DNS event type,\n`com.warehouse.wes.workforce-management.<entity>.<EventName>`.\n",
                        "x-parser-schema-id": "<anonymous-schema-4>"
                      },
                      "subject": {
                        "type": "string",
                        "description": "Identifier of the aggregate instance this occurrence is about —\nan associate id, a path id, or a `buildingId/shiftId` pair. Never\nempty.\n",
                        "minLength": 1,
                        "x-parser-schema-id": "<anonymous-schema-5>"
                      },
                      "time": {
                        "type": "string",
                        "format": "date-time",
                        "description": "RFC3339 UTC timestamp of when the event occurred in the domain.",
                        "x-parser-schema-id": "<anonymous-schema-6>"
                      },
                      "datacontenttype": {
                        "type": "string",
                        "description": "Content type of the `data` member. Always \"application/json\".",
                        "enum": [
                          "application/json"
                        ],
                        "x-parser-schema-id": "<anonymous-schema-7>"
                      },
                      "dataschema": {
                        "type": "string",
                        "format": "uri",
                        "description": "Absolute URI naming the payload shape,\n`urn:warehouse:workforce-management:<events|analytics>:<EventName>:v<N>`.\n",
                        "x-parser-schema-id": "<anonymous-schema-8>"
                      },
                      "data": {
                        "type": "object",
                        "description": "The event payload.",
                        "x-parser-schema-id": "<anonymous-schema-9>"
                      }
                    },
                    "x-parser-schema-id": "CloudEventBase"
                  },
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.workforce-management.shiftplan.ShiftPlanCommitted",
                        "x-parser-schema-id": "<anonymous-schema-11>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:events:ShiftPlanCommitted:v1",
                        "x-parser-schema-id": "<anonymous-schema-12>"
                      },
                      "data": {
                        "type": "object",
                        "description": "One committed PathPlan line, in the context of its building and shift.",
                        "required": [
                          "building_id",
                          "shift_id",
                          "path_id",
                          "planned_heads",
                          "planned_rate",
                          "planned_hours"
                        ],
                        "properties": {
                          "site_code": {
                            "type": "string",
                            "description": "Canonical name of the shift-plan key (ADR 0035): the Site\ncode the shift plan was committed for. Carries the SAME\nvalue as `building_id`. Added after v1 shipped, so it is\ndeliberately not `required` -- messages produced before\nthe addition lack it; consumers must fall back to\n`building_id` when it is absent. The first segment of\n`subject` and of the Kafka key is this value.\n",
                            "x-parser-schema-id": "<anonymous-schema-14>"
                          },
                          "building_id": {
                            "type": "string",
                            "deprecated": true,
                            "description": "DEPRECATED -- use `site_code`; same value. Kept, not\nremoved (additive change, no `.v2`); removal needs a later\nbreaking ADR. Site the shift plan was committed for.\n",
                            "x-parser-schema-id": "<anonymous-schema-15>"
                          },
                          "shift_id": {
                            "type": "string",
                            "description": "Shift the plan covers. One ShiftPlan exists per site per shift.",
                            "x-parser-schema-id": "<anonymous-schema-16>"
                          },
                          "path_id": {
                            "type": "string",
                            "description": "Process path this line plans headcount for, e.g. \"pack\".",
                            "x-parser-schema-id": "<anonymous-schema-17>"
                          },
                          "planned_heads": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Heads committed to this path. Never exceeds the path's installed stations.",
                            "x-parser-schema-id": "<anonymous-schema-18>"
                          },
                          "planned_rate": {
                            "type": "number",
                            "description": "Planned units per hour per head used to size this line.",
                            "x-parser-schema-id": "<anonymous-schema-19>"
                          },
                          "planned_hours": {
                            "type": "number",
                            "description": "Total labor hours committed to this path for the shift.",
                            "x-parser-schema-id": "<anonymous-schema-20>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-13>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-10>"
                  }
                ],
                "x-parser-schema-id": "ShiftPlanCommittedEvent"
              },
              "examples": [
                {
                  "name": "packLineCommitted",
                  "summary": "One of three messages fanned out from a plan committed for building BLD1, shift SHIFT1.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "9f1c2b7e-4c3a-4a1d-9f0b-6c2b8a7d1e33",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.shiftplan.ShiftPlanCommitted",
                    "subject": "BLD1/SHIFT1",
                    "time": "2026-08-21T22:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:events:ShiftPlanCommitted:v1",
                    "data": {
                      "site_code": "BLD1",
                      "building_id": "BLD1",
                      "shift_id": "SHIFT1",
                      "path_id": "pack",
                      "planned_heads": 3,
                      "planned_rate": 50,
                      "planned_hours": 24
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "pending: intended consumer workforce-scheduling (workforce-management ADR 0046) is not built or registered yet; it must declare the type in its asyncapi",
              "name": "AssociateShiftStarted",
              "title": "Associate shift started (integration)",
              "summary": "An associate's roster entry opened at a site; the clock-in fact other contexts compare with their schedule.",
              "description": "Published to `warehouse.workforce.events` (ADR 0046, additive). The\nintegration form of the event: same `type` as the analytics message,\n`dataschema` `urn:warehouse:workforce-management:events:AssociateShiftStarted:v1`\nand a payload of the associate and, when known, the site. The\ncertifications held at shift start are not carried; they are not an\nattendance fact. `time` is when the roster entry was created.\n\nKafka key and `subject` are the associate id. One message per\noccurrence, with an `id` minted once and persisted with the outbox row.\n`site_code` is omitted when the site is unknown (a roster entry\ncreated before the site was recorded): consumers must treat absence as\n\"unknown\", never as a site and never as \"all sites\". No shift key is\ncarried: a roster entry has none; a consumer matches the associate and\nsite to its own shift window by `time`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "associate"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "AssociateShiftStarted CloudEvent (integration)",
                "description": "CloudEvent for the integration form of an associate's shift start.",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.workforce-management.associate.AssociateShiftStarted",
                        "x-parser-schema-id": "<anonymous-schema-22>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:events:AssociateShiftStarted:v1",
                        "x-parser-schema-id": "<anonymous-schema-23>"
                      },
                      "data": {
                        "type": "object",
                        "description": "The associate now on shift, and the site when known.",
                        "required": [
                          "associate_id"
                        ],
                        "properties": {
                          "associate_id": {
                            "type": "string",
                            "description": "Identifier of the associate.",
                            "x-parser-schema-id": "<anonymous-schema-25>"
                          },
                          "site_code": {
                            "type": "string",
                            "description": "Canonical site the associate works at (ADR 0034). Omitted\nwhen the site is unknown; absence means unknown, not\n\"all sites\". Not `required`: roster entries created before\nthe site was recorded lack it.\n",
                            "x-parser-schema-id": "<anonymous-schema-26>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-24>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-21>"
                  }
                ],
                "x-parser-schema-id": "AssociateShiftStartedIntegrationEvent"
              },
              "examples": [
                {
                  "name": "clockedInAtSite",
                  "summary": "Associate A-1001 starts a shift at site BLD1.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7a3e1c9d-2b4f-4e8a-91d6-0c5b8f2a6d13",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.associate.AssociateShiftStarted",
                    "subject": "A-1001",
                    "time": "2026-08-21T22:05:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:events:AssociateShiftStarted:v1",
                    "data": {
                      "associate_id": "A-1001",
                      "site_code": "BLD1"
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "pending: intended consumer workforce-scheduling (workforce-management ADR 0046) is not built or registered yet; it must declare the type in its asyncapi",
              "name": "AssociateShiftEnded",
              "title": "Associate shift ended (integration)",
              "summary": "An associate's roster entry closed at a site; the clock-out fact other contexts compare with their schedule.",
              "description": "Published to `warehouse.workforce.events` (ADR 0046, additive). The\nintegration form of the event, `dataschema`\n`urn:warehouse:workforce-management:events:AssociateShiftEnded:v1`.\nSame keying, `site_code` and unknown-site rules as\n`AssociateShiftStartedIntegration`. Ending an already-ended shift\nraises nothing, so there is at most one such message per roster entry.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "associate"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "AssociateShiftEnded CloudEvent (integration)",
                "description": "CloudEvent for the integration form of an associate's shift end.",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.workforce-management.associate.AssociateShiftEnded",
                        "x-parser-schema-id": "<anonymous-schema-28>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:events:AssociateShiftEnded:v1",
                        "x-parser-schema-id": "<anonymous-schema-29>"
                      },
                      "data": {
                        "type": "object",
                        "description": "The associate whose shift closed, and the site when known.",
                        "required": [
                          "associate_id"
                        ],
                        "properties": {
                          "associate_id": {
                            "type": "string",
                            "description": "Identifier of the associate.",
                            "x-parser-schema-id": "<anonymous-schema-31>"
                          },
                          "site_code": {
                            "type": "string",
                            "description": "Canonical site the associate works at (ADR 0034). Omitted\nwhen the site is unknown; absence means unknown, not\n\"all sites\". Not `required`: roster entries created before\nthe site was recorded lack it.\n",
                            "x-parser-schema-id": "<anonymous-schema-32>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-30>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-27>"
                  }
                ],
                "x-parser-schema-id": "AssociateShiftEndedIntegrationEvent"
              },
              "examples": [
                {
                  "name": "clockedOutAtSite",
                  "summary": "Associate A-1001 ends the shift at site BLD1.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "b81d4f6a-3c27-4a95-8e0b-5d9a1c7e4f20",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.associate.AssociateShiftEnded",
                    "subject": "A-1001",
                    "time": "2026-08-22T06:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:events:AssociateShiftEnded:v1",
                    "data": {
                      "associate_id": "A-1001",
                      "site_code": "BLD1"
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "pending: intended consumer warehouse-planning (shift projection) is not built yet; it must declare the type in its asyncapi",
              "name": "PathHeadcountSampled",
              "title": "Path head count sampled",
              "summary": "How many people one site has on one process path now, as counts only.",
              "description": "Published to `warehouse.workforce.events` (ADR 0049), dataschema\n`urn:warehouse:workforce-management:events:PathHeadcountSampled:v1`,\nonly while `PATH_HEADCOUNT_INTERVAL` is set (default `0`, off). One\nmessage per (site, path) per pass; key and `subject` are\n`<siteCode>/<pathId>`. A full snapshot: apply it only when `version` is\ngreater than the stored one. A path that empties is published once with\nboth counts 0. It carries no associate id.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "assignment"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "PathHeadcountSampled CloudEvent",
                "description": "CloudEvent for one head count snapshot of a (site, path).",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.workforce-management.assignment.PathHeadcountSampled",
                        "x-parser-schema-id": "<anonymous-schema-34>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:events:PathHeadcountSampled:v1",
                        "x-parser-schema-id": "<anonymous-schema-35>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Head counts of one path at one site; counts only.",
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
                            "description": "Canonical Site code.",
                            "x-parser-schema-id": "<anonymous-schema-37>"
                          },
                          "path_id": {
                            "type": "string",
                            "description": "Canonical process-path id (trimmed, upper case).",
                            "x-parser-schema-id": "<anonymous-schema-38>"
                          },
                          "working_heads": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "People assigned to the path, not on a break.",
                            "x-parser-schema-id": "<anonymous-schema-39>"
                          },
                          "on_break_heads": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "People assigned to the path and on a break.",
                            "x-parser-schema-id": "<anonymous-schema-40>"
                          },
                          "observed_at": {
                            "type": "string",
                            "format": "date-time",
                            "description": "When the count was taken (UTC).",
                            "x-parser-schema-id": "<anonymous-schema-41>"
                          },
                          "version": {
                            "type": "integer",
                            "format": "int64",
                            "minimum": 1,
                            "description": "Grows with every sample of this (site, path).",
                            "x-parser-schema-id": "<anonymous-schema-42>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-36>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-33>"
                  }
                ],
                "x-parser-schema-id": "PathHeadcountSampledEvent"
              },
              "examples": [
                {
                  "name": "packWithOneOnBreak",
                  "summary": "Three people working PACK at WH1 and one on a break.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "4f0c2a1e-6b9d-4c3a-9a57-1d2e8f70b6c4",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.assignment.PathHeadcountSampled",
                    "subject": "WH1/PACK",
                    "time": "2026-08-22T10:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:events:PathHeadcountSampled:v1",
                    "data": {
                      "site_code": "WH1",
                      "path_id": "PACK",
                      "working_heads": 3,
                      "on_break_heads": 1,
                      "observed_at": "2026-08-22T10:00:00Z",
                      "version": 42
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "a supervisor reads recommendations over REST; no context consumes the event",
              "name": "LabourMoveRecommended",
              "title": "Labour move recommended",
              "summary": "A number of heads is recommended to move between two process paths.",
              "description": "Published to `warehouse.workforce.events` (ADR 0049), dataschema\n`urn:warehouse:workforce-management:events:LabourMoveRecommended:v1`,\nonly while `MOVE_RECOMMENDATIONS_ENABLED` is true (default `false`).\nKey and `subject` are `<siteCode>/<shiftId>`. Heads only, no associate\nid. Nobody has been moved.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "assignment"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "LabourMoveRecommended CloudEvent",
                "description": "CloudEvent for one recommended move of a number of heads.",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.workforce-management.moverecommendation.LabourMoveRecommended",
                        "x-parser-schema-id": "<anonymous-schema-44>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:events:LabourMoveRecommended:v1",
                        "x-parser-schema-id": "<anonymous-schema-45>"
                      },
                      "data": {
                        "type": "object",
                        "description": "One recommended move; heads only.",
                        "required": [
                          "recommendation_id",
                          "site_code",
                          "shift_id",
                          "from_path_id",
                          "to_path_id",
                          "heads",
                          "cutoff_at",
                          "expires_at"
                        ],
                        "properties": {
                          "recommendation_id": {
                            "type": "string",
                            "description": "Id of the recommendation.",
                            "x-parser-schema-id": "<anonymous-schema-47>"
                          },
                          "site_code": {
                            "type": "string",
                            "description": "Canonical Site code.",
                            "x-parser-schema-id": "<anonymous-schema-48>"
                          },
                          "shift_id": {
                            "type": "string",
                            "description": "Shift of the committed plan.",
                            "x-parser-schema-id": "<anonymous-schema-49>"
                          },
                          "from_path_id": {
                            "type": "string",
                            "description": "Canonical donor path id.",
                            "x-parser-schema-id": "<anonymous-schema-50>"
                          },
                          "to_path_id": {
                            "type": "string",
                            "description": "Canonical receiver path id.",
                            "x-parser-schema-id": "<anonymous-schema-51>"
                          },
                          "heads": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "Number of people to move.",
                            "x-parser-schema-id": "<anonymous-schema-52>"
                          },
                          "cutoff_at": {
                            "type": "string",
                            "format": "date-time",
                            "description": "The receiver's earliest at-risk cutoff.",
                            "x-parser-schema-id": "<anonymous-schema-53>"
                          },
                          "expires_at": {
                            "type": "string",
                            "format": "date-time",
                            "description": "When the recommendation expires.",
                            "x-parser-schema-id": "<anonymous-schema-54>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-46>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-43>"
                  }
                ],
                "x-parser-schema-id": "LabourMoveRecommendedEvent"
              },
              "examples": [
                {
                  "name": "twoHeadsToPack",
                  "summary": "Two heads from PICK to PACK at WH1.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7a1d9c44-2f0b-4d6a-8c3e-5b9f1e2a7d10",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.moverecommendation.LabourMoveRecommended",
                    "subject": "WH1/shift-1",
                    "time": "2026-12-26T12:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:events:LabourMoveRecommended:v1",
                    "data": {
                      "recommendation_id": "9b2c",
                      "site_code": "WH1",
                      "shift_id": "shift-1",
                      "from_path_id": "PICK",
                      "to_path_id": "PACK",
                      "heads": 2,
                      "cutoff_at": "2026-12-26T13:00:00Z",
                      "expires_at": "2026-12-26T12:10:00Z"
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.workforce.analytics": {
      "description": "Internal analytics topic (ADR-0010), matching the `AnalyticsTopic`\nconstant in `internal/adapters/outbound/kafka/analytics_publisher.go`.\nEvery domain event this context raises is published here as a\nCloudEvents 1.0 structured-mode event with dataschema\n`urn:warehouse:workforce-management:analytics:<EventName>:v1`. Consumed\nby this service's own analytics projector (`workforce-analytics`\nconsumer group), which dedupes on `id` and dead-letters anything that\nfails CloudEvents validation to `warehouse.workforce.analytics.dlq`.\n",
      "subscribe": {
        "operationId": "consumeWorkforceAnalytics",
        "summary": "Consume Workforce Management analytics events.",
        "description": "Subscribe to the analytics stream. Route on the full `type`; the same\noccurrence carries the same `type` as on the integration topic, and\n`dataschema` distinguishes the analytics payload shape.\n",
        "tags": [
          {
            "name": "workforce-management"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "ShiftPlanCommitted",
              "title": "Shift plan committed (analytics)",
              "summary": "The analytics-topic form of a shift-plan commit — one message per commit, not per line.",
              "description": "Published only to `warehouse.workforce.analytics`. Same `type` as the\nintegration message, different `dataschema` and payload: one message\nper commit carrying just the plan's identity. Kafka key is the\nbuilding id; `subject` is the ShiftPlan aggregate id\n`<buildingId>/<shiftId>`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "shiftplan"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "ShiftPlanCommitted analytics CloudEvent",
                "description": "CloudEvent for one shift-plan commit on the analytics topic.",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event (same occurrence type as the integration message).",
                        "const": "com.warehouse.wes.workforce-management.shiftplan.ShiftPlanCommitted",
                        "x-parser-schema-id": "<anonymous-schema-56>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:analytics:ShiftPlanCommitted:v1",
                        "x-parser-schema-id": "<anonymous-schema-57>"
                      },
                      "data": {
                        "type": "object",
                        "description": "The committed plan's identity.",
                        "required": [
                          "building_id",
                          "shift_id"
                        ],
                        "properties": {
                          "site_code": {
                            "type": "string",
                            "description": "Canonical name of the shift-plan key (ADR 0035): the Site\ncode the shift plan was committed for. Carries the SAME\nvalue as `building_id`. Added after v1 shipped, so it is\ndeliberately not `required` -- messages produced before\nthe addition lack it; consumers must fall back to\n`building_id` when it is absent.\n",
                            "x-parser-schema-id": "<anonymous-schema-59>"
                          },
                          "building_id": {
                            "type": "string",
                            "deprecated": true,
                            "description": "DEPRECATED -- use `site_code`; same value. Kept, not\nremoved (additive change, no `.v2`); removal needs a later\nbreaking ADR. Site the shift plan was committed for.\n",
                            "x-parser-schema-id": "<anonymous-schema-60>"
                          },
                          "shift_id": {
                            "type": "string",
                            "description": "Shift the plan covers.",
                            "x-parser-schema-id": "<anonymous-schema-61>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-58>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-55>"
                  }
                ],
                "x-parser-schema-id": "ShiftPlanCommittedAnalyticsEvent"
              },
              "examples": [
                {
                  "name": "planCommittedAnalytics",
                  "summary": "The analytics record of a plan committed for building BLD1, shift SHIFT1.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "4f2a9c1d-7b3e-4d8a-9e61-2c5b7a0d3f19",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.shiftplan.ShiftPlanCommitted",
                    "subject": "BLD1/SHIFT1",
                    "time": "2026-08-21T22:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:analytics:ShiftPlanCommitted:v1",
                    "data": {
                      "site_code": "BLD1",
                      "building_id": "BLD1",
                      "shift_id": "SHIFT1"
                    }
                  }
                }
              ]
            },
            {
              "name": "ShiftPlanProposed",
              "title": "Shift plan proposed",
              "summary": "Heads for a path were computed from charge and planned rate, ahead of any human commit.",
              "description": "Raised by the `ShiftPlan` aggregate when heads for a path are\nproposed as a pure computation — `heads = ceil(charge / plannedRate)`\n— before a human commits anything. A proposal is advisory: the\nsoftware proposes, a human commits.\n\n**Not on the integration topic.** Published only to the internal\nanalytics topic `warehouse.workforce.analytics` (dataschema\n`urn:warehouse:workforce-management:analytics:<EventName>:v1`).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "shiftplan"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "ShiftPlanProposed CloudEvent",
                "description": "CloudEvent for a proposed, not-yet-committed headcount figure for one path.",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.workforce-management.shiftplan.ShiftPlanProposed",
                        "x-parser-schema-id": "<anonymous-schema-63>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:analytics:ShiftPlanProposed:v1",
                        "x-parser-schema-id": "<anonymous-schema-64>"
                      },
                      "data": {
                        "type": "object",
                        "description": "The computed proposal for one path, ahead of a human commit.",
                        "required": [
                          "building_id",
                          "path_id",
                          "planned_heads",
                          "planned_rate"
                        ],
                        "properties": {
                          "site_code": {
                            "type": "string",
                            "description": "Canonical name of the shift-plan key (ADR 0035): the Site\ncode the proposal was computed for. Carries the SAME\nvalue as `building_id`. Added after v1 shipped, so it is\ndeliberately not `required`; consumers must fall back to\n`building_id` when it is absent.\n",
                            "x-parser-schema-id": "<anonymous-schema-66>"
                          },
                          "building_id": {
                            "type": "string",
                            "deprecated": true,
                            "description": "DEPRECATED -- use `site_code`; same value. Kept, not\nremoved (additive change, no `.v2`); removal needs a later\nbreaking ADR. Site the proposal was computed for.\n",
                            "x-parser-schema-id": "<anonymous-schema-67>"
                          },
                          "path_id": {
                            "type": "string",
                            "description": "Process path the heads were proposed for.",
                            "x-parser-schema-id": "<anonymous-schema-68>"
                          },
                          "planned_heads": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Proposed heads, computed as ceil(charge / plannedRate).",
                            "x-parser-schema-id": "<anonymous-schema-69>"
                          },
                          "planned_rate": {
                            "type": "number",
                            "description": "Planned units per hour per head used in the computation.",
                            "x-parser-schema-id": "<anonymous-schema-70>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-65>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-62>"
                  }
                ],
                "x-parser-schema-id": "ShiftPlanProposedEvent"
              },
              "examples": [
                {
                  "name": "packHeadsProposed",
                  "summary": "Six heads proposed for the pack path at a planned rate of 50 units/hour.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "3d4a1f60-2b8e-4c17-8a55-0c6f9d2b41aa",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.shiftplan.ShiftPlanProposed",
                    "subject": "pack",
                    "time": "2026-08-21T21:30:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:analytics:ShiftPlanProposed:v1",
                    "data": {
                      "site_code": "BLD1",
                      "building_id": "BLD1",
                      "path_id": "pack",
                      "planned_heads": 6,
                      "planned_rate": 50
                    }
                  }
                }
              ]
            },
            {
              "name": "PathUnderstaffed",
              "title": "Path understaffed",
              "summary": "A path's active assignments fall short of its committed planned heads.",
              "description": "Raised when the staffing-gap read model finds that a path's active\n`LaborAssignment` count is below the `plannedHeads` committed for it\non the current `ShiftPlan`. This is a **flag, not a decision**: this\nbounded context surfaces the gap and never moves anyone in response.\nRebalancing is a human call, recorded back here as a new assignment.\n\n**Site scope (ADR 0034, additive).** When the gap was requested for\none canonical site, `data.site_code` carries it and `active_heads`\ncounts only associates with an active shift at that site. When\n`site_code` is absent the gap is **unscoped** (every site together,\nthe pre-ADR-0034 behaviour): consumers MUST treat absence as\n\"unscoped\", never as a particular site.\n\n**Not on the integration topic.** Published only to the internal\nanalytics topic `warehouse.workforce.analytics` (dataschema\n`urn:warehouse:workforce-management:analytics:<EventName>:v1`).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "shiftplan"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "PathUnderstaffed CloudEvent",
                "description": "CloudEvent for the staffing-gap flag on a single path.",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.workforce-management.shiftplan.PathUnderstaffed",
                        "x-parser-schema-id": "<anonymous-schema-72>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:analytics:PathUnderstaffed:v1",
                        "x-parser-schema-id": "<anonymous-schema-73>"
                      },
                      "data": {
                        "type": "object",
                        "description": "Planned versus actually active heads for one path.",
                        "required": [
                          "path_id",
                          "planned_heads",
                          "active_heads"
                        ],
                        "properties": {
                          "path_id": {
                            "type": "string",
                            "description": "Process path whose active assignments fall short of plan.",
                            "x-parser-schema-id": "<anonymous-schema-75>"
                          },
                          "planned_heads": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Heads committed to this path on the current ShiftPlan.",
                            "x-parser-schema-id": "<anonymous-schema-76>"
                          },
                          "active_heads": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Count of currently ACTIVE LaborAssignments on this path.",
                            "x-parser-schema-id": "<anonymous-schema-77>"
                          },
                          "site_code": {
                            "type": "string",
                            "description": "ADDITIVE and optional (ADR 0034; the payload stays v1). The canonical Site code (the facility-layout Site code, the same identifier warehouse-planning carries as `site_id`) the gap was computed for: `active_heads` then counts only associates with an active shift at that site. Omitted when the gap was computed fleet-wide, so consumers MUST treat absence as \"unscoped\" (every site together), never as a particular site.",
                            "example": "WH1",
                            "x-parser-schema-id": "<anonymous-schema-78>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-74>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-71>"
                  }
                ],
                "x-parser-schema-id": "PathUnderstaffedEvent"
              },
              "examples": [
                {
                  "name": "packUnderstaffed",
                  "summary": "The pack path is planned for 5 heads but only 3 assignments are active.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "b81e5f2c-7a94-4d0e-9c33-1e7f4b6a8d05",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.shiftplan.PathUnderstaffed",
                    "subject": "pack",
                    "time": "2026-08-22T02:15:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:analytics:PathUnderstaffed:v1",
                    "data": {
                      "path_id": "pack",
                      "planned_heads": 5,
                      "active_heads": 3
                    }
                  }
                },
                {
                  "name": "packUnderstaffedAtSite",
                  "summary": "The same gap computed for site WH1 only (additive site_code).",
                  "payload": {
                    "specversion": "1.0",
                    "id": "c92f6a3d-8ba5-4e1f-8d44-2f8a5c7b9e16",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.shiftplan.PathUnderstaffed",
                    "subject": "pack",
                    "time": "2026-08-22T02:15:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:analytics:PathUnderstaffed:v1",
                    "data": {
                      "path_id": "pack",
                      "planned_heads": 5,
                      "active_heads": 2,
                      "site_code": "WH1"
                    }
                  }
                }
              ]
            },
            {
              "name": "AssociateShiftStarted",
              "title": "Associate shift started",
              "summary": "An associate's roster entry was created for the shift, with their certifications.",
              "description": "Raised by the `AssociateShift` aggregate when an associate's shift\nroster entry is created. The associate's certifications are the\nqualification gate for assignment: an associate untrained on a path\ncannot be placed on it.\n\n**Analytics form.** This message is the analytics-topic form\n(`warehouse.workforce.analytics`, dataschema\n`urn:warehouse:workforce-management:analytics:<EventName>:v1`). Same\n`type` as `AssociateShiftStartedIntegration` (ADR 0046), a different `dataschema` and\npayload; that one is on the integration topic.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "associate"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "AssociateShiftStarted CloudEvent",
                "description": "CloudEvent for the creation of an associate's shift roster entry.",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.workforce-management.associate.AssociateShiftStarted",
                        "x-parser-schema-id": "<anonymous-schema-80>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:analytics:AssociateShiftStarted:v1",
                        "x-parser-schema-id": "<anonymous-schema-81>"
                      },
                      "data": {
                        "type": "object",
                        "description": "The associate now on shift. The certifications held at shift\nstart are not carried on the wire; each one is published as its\nown AssociateCertified event.\n",
                        "required": [
                          "associate_id"
                        ],
                        "properties": {
                          "associate_id": {
                            "type": "string",
                            "description": "Identifier of the associate starting the shift.",
                            "x-parser-schema-id": "<anonymous-schema-83>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-82>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-79>"
                  }
                ],
                "x-parser-schema-id": "AssociateShiftStartedEvent"
              },
              "examples": [
                {
                  "name": "associateOnShift",
                  "summary": "Associate A-1001 starts a shift.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "c4d9a1b2-5e63-4f8a-b0d7-2a9c3e1f7b44",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.associate.AssociateShiftStarted",
                    "subject": "A-1001",
                    "time": "2026-08-21T22:05:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:analytics:AssociateShiftStarted:v1",
                    "data": {
                      "associate_id": "A-1001"
                    }
                  }
                }
              ]
            },
            {
              "name": "AssociateCertified",
              "title": "Associate certified",
              "summary": "A certification was added to an associate's roster entry.",
              "description": "Raised by the `AssociateShift` aggregate when a named qualification\n(for example `pack`, `pick` or `hazmat`) is added to an associate.\nCertifications gate assignment: `AssignLabor` rejects an associate\nwho does not hold the path's required certification.\n\n**Not on the integration topic.** Published only to the internal\nanalytics topic `warehouse.workforce.analytics` (dataschema\n`urn:warehouse:workforce-management:analytics:<EventName>:v1`).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "associate"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "AssociateCertified CloudEvent",
                "description": "CloudEvent for adding one certification to an associate.",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.workforce-management.associate.AssociateCertified",
                        "x-parser-schema-id": "<anonymous-schema-85>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:analytics:AssociateCertified:v1",
                        "x-parser-schema-id": "<anonymous-schema-86>"
                      },
                      "data": {
                        "type": "object",
                        "description": "The associate and the certification granted to them.",
                        "required": [
                          "associate_id",
                          "certification"
                        ],
                        "properties": {
                          "associate_id": {
                            "type": "string",
                            "description": "Identifier of the associate being certified.",
                            "x-parser-schema-id": "<anonymous-schema-88>"
                          },
                          "certification": {
                            "type": "string",
                            "description": "The named qualification granted, e.g. \"hazmat\".",
                            "x-parser-schema-id": "<anonymous-schema-89>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-87>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-84>"
                  }
                ],
                "x-parser-schema-id": "AssociateCertifiedEvent"
              },
              "examples": [
                {
                  "name": "hazmatCertified",
                  "summary": "Associate A-1001 gains the hazmat certification mid-shift.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7e2f80a3-91c4-4b56-8de1-3f5a2c9b6d18",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.associate.AssociateCertified",
                    "subject": "A-1001",
                    "time": "2026-08-22T00:40:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:analytics:AssociateCertified:v1",
                    "data": {
                      "associate_id": "A-1001",
                      "certification": "hazmat"
                    }
                  }
                }
              ]
            },
            {
              "name": "AssociateBreakStarted",
              "title": "Associate break started",
              "summary": "An associate began a logged break and is no longer assignable.",
              "description": "Raised by the `AssociateShift` aggregate when an associate begins a\nlogged break. While a break is active the associate cannot be given a\nnew `LaborAssignment` — `AssignLabor` rejects the attempt.\n\n**Not on the integration topic.** Published only to the internal\nanalytics topic `warehouse.workforce.analytics` (dataschema\n`urn:warehouse:workforce-management:analytics:<EventName>:v1`).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "associate"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "AssociateBreakStarted CloudEvent",
                "description": "CloudEvent for the start of an associate's logged break.",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.workforce-management.associate.AssociateBreakStarted",
                        "x-parser-schema-id": "<anonymous-schema-91>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:analytics:AssociateBreakStarted:v1",
                        "x-parser-schema-id": "<anonymous-schema-92>"
                      },
                      "data": {
                        "type": "object",
                        "description": "The associate who went on break.",
                        "required": [
                          "associate_id"
                        ],
                        "properties": {
                          "associate_id": {
                            "type": "string",
                            "description": "Identifier of the associate starting a break.",
                            "x-parser-schema-id": "<anonymous-schema-94>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-93>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-90>"
                  }
                ],
                "x-parser-schema-id": "AssociateBreakStartedEvent"
              },
              "examples": [
                {
                  "name": "breakStarted",
                  "summary": "Associate A-1001 goes on break.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "1a6b4c8d-0e27-43f9-9b51-8c7d2e4a5f36",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.associate.AssociateBreakStarted",
                    "subject": "A-1001",
                    "time": "2026-08-22T01:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:analytics:AssociateBreakStarted:v1",
                    "data": {
                      "associate_id": "A-1001"
                    }
                  }
                }
              ]
            },
            {
              "name": "AssociateBreakEnded",
              "title": "Associate break ended",
              "summary": "An associate ended a logged break and is assignable again.",
              "description": "Raised by the `AssociateShift` aggregate when an associate's logged\nbreak ends. The associate becomes eligible for a new\n`LaborAssignment` again, subject to the certification gate.\n\n**Not on the integration topic.** Published only to the internal\nanalytics topic `warehouse.workforce.analytics` (dataschema\n`urn:warehouse:workforce-management:analytics:<EventName>:v1`).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "associate"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "AssociateBreakEnded CloudEvent",
                "description": "CloudEvent for the end of an associate's logged break.",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.workforce-management.associate.AssociateBreakEnded",
                        "x-parser-schema-id": "<anonymous-schema-96>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:analytics:AssociateBreakEnded:v1",
                        "x-parser-schema-id": "<anonymous-schema-97>"
                      },
                      "data": {
                        "type": "object",
                        "description": "The associate who returned from break.",
                        "required": [
                          "associate_id"
                        ],
                        "properties": {
                          "associate_id": {
                            "type": "string",
                            "description": "Identifier of the associate ending a break.",
                            "x-parser-schema-id": "<anonymous-schema-99>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-98>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-95>"
                  }
                ],
                "x-parser-schema-id": "AssociateBreakEndedEvent"
              },
              "examples": [
                {
                  "name": "breakEnded",
                  "summary": "Associate A-1001 returns from break.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "5c0d8e19-6a3b-472c-91ef-4b8a0d6c3e57",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.associate.AssociateBreakEnded",
                    "subject": "A-1001",
                    "time": "2026-08-22T01:30:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:analytics:AssociateBreakEnded:v1",
                    "data": {
                      "associate_id": "A-1001"
                    }
                  }
                }
              ]
            },
            {
              "name": "AssociateShiftEnded",
              "title": "Associate shift ended",
              "summary": "An associate's shift closed, ending all of their active assignments.",
              "description": "Raised by the `AssociateShift` aggregate when an associate's shift\ncloses. Closing a shift ends every active `LaborAssignment` for that\nassociate, so downstream consumers should treat this as a terminal\nsignal for the associate's labor picture on the shift.\n\n**Analytics form.** This message is the analytics-topic form\n(`warehouse.workforce.analytics`, dataschema\n`urn:warehouse:workforce-management:analytics:<EventName>:v1`). Same\n`type` as `AssociateShiftEndedIntegration` (ADR 0046), a different `dataschema` and\npayload; that one is on the integration topic.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "associate"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "AssociateShiftEnded CloudEvent",
                "description": "CloudEvent for the close of an associate's shift.",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.workforce-management.associate.AssociateShiftEnded",
                        "x-parser-schema-id": "<anonymous-schema-101>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:analytics:AssociateShiftEnded:v1",
                        "x-parser-schema-id": "<anonymous-schema-102>"
                      },
                      "data": {
                        "type": "object",
                        "description": "The associate whose shift closed, ending all active assignments.",
                        "required": [
                          "associate_id"
                        ],
                        "properties": {
                          "associate_id": {
                            "type": "string",
                            "description": "Identifier of the associate whose shift ended.",
                            "x-parser-schema-id": "<anonymous-schema-104>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-103>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-100>"
                  }
                ],
                "x-parser-schema-id": "AssociateShiftEndedEvent"
              },
              "examples": [
                {
                  "name": "shiftEnded",
                  "summary": "Associate A-1001 clocks out at end of shift.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "e2b7d3f4-8c15-4a6e-b09d-7f3c1a5b2d68",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.associate.AssociateShiftEnded",
                    "subject": "A-1001",
                    "time": "2026-08-22T06:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:analytics:AssociateShiftEnded:v1",
                    "data": {
                      "associate_id": "A-1001"
                    }
                  }
                }
              ]
            },
            {
              "name": "LaborAssigned",
              "title": "Labor assigned",
              "summary": "An associate was placed on a process path for an interval.",
              "description": "Raised by the `LaborAssignment` aggregate when an associate is\nassigned to a process path. The domain enforces two hard invariants\nbefore this event exists: the associate holds the path's required\ncertification, and the associate has no other ACTIVE assignment (no\ndouble-booking across paths).\n\nNote the path boundary: this places an associate on a *path*, never\non a specific task. Dispatching individual tasks belongs to\nFulfillment Execution.\n\n**Attribution (additive).** When the assignment was requested through\nthe MCP `assign_labor` tool or the A2A `assign_labor` skill, `data`\nalso carries `initiated_by` (`via` = `mcp` or `a2a`, set by the\nadapter, plus the caller's optional `proposal_id`, `approved_by` and\n`agent_id`). It is absent for REST and every other caller: absence\nmeans \"not agent-initiated\". It is event data only; no CloudEvents\nextension attribute is added, and the `v1` dataschema is unchanged.\n\n**Not on the integration topic.** Published only to the internal\nanalytics topic `warehouse.workforce.analytics` (dataschema\n`urn:warehouse:workforce-management:analytics:<EventName>:v1`).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "assignment"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "LaborAssigned CloudEvent",
                "description": "CloudEvent for placing an associate on a process path.",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.workforce-management.assignment.LaborAssigned",
                        "x-parser-schema-id": "<anonymous-schema-106>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:analytics:LaborAssigned:v1",
                        "x-parser-schema-id": "<anonymous-schema-107>"
                      },
                      "data": {
                        "type": "object",
                        "description": "The associate and the path they were assigned to.",
                        "required": [
                          "associate_id",
                          "path_id"
                        ],
                        "properties": {
                          "associate_id": {
                            "type": "string",
                            "description": "Identifier of the assigned associate.",
                            "x-parser-schema-id": "<anonymous-schema-109>"
                          },
                          "path_id": {
                            "type": "string",
                            "description": "Process path the associate now works, e.g. \"pack\". Never a task id.",
                            "x-parser-schema-id": "<anonymous-schema-110>"
                          },
                          "initiated_by": {
                            "type": "object",
                            "description": "Attribution of an agent-initiated assignment (additive, event data\nonly). Present on `LaborAssigned` / `LaborReassigned` only when the\ncall arrived through the MCP `assign_labor` tool or the A2A\n`assign_labor` skill; absent for REST. `via` is stamped by the\nadapter, never supplied by the caller. The other members are the\ncaller's optional free-form labels (trimmed, at most 128\ncharacters); they carry no authority and are omitted when not given.\n",
                            "required": [
                              "via"
                            ],
                            "properties": {
                              "via": {
                                "type": "string",
                                "enum": [
                                  "mcp",
                                  "a2a"
                                ],
                                "description": "The agent surface the call arrived through; set by the adapter.",
                                "x-parser-schema-id": "<anonymous-schema-111>"
                              },
                              "proposal_id": {
                                "type": "string",
                                "maxLength": 128,
                                "description": "Identifier of the proposal the agent executed, when given.",
                                "x-parser-schema-id": "<anonymous-schema-112>"
                              },
                              "approved_by": {
                                "type": "string",
                                "maxLength": 128,
                                "description": "Identifier of the human who approved the proposal, when given.",
                                "x-parser-schema-id": "<anonymous-schema-113>"
                              },
                              "agent_id": {
                                "type": "string",
                                "maxLength": 128,
                                "description": "Identifier of the calling agent, when given.",
                                "x-parser-schema-id": "<anonymous-schema-114>"
                              }
                            },
                            "x-parser-schema-id": "InitiatedBy"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-108>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-105>"
                  }
                ],
                "x-parser-schema-id": "LaborAssignedEvent"
              },
              "examples": [
                {
                  "name": "assignedToPack",
                  "summary": "Associate A-1001 is assigned to the pack path.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "0b3f6a29-4d71-4e8c-a25b-9e1d7c4f8a02",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.assignment.LaborAssigned",
                    "subject": "A-1001",
                    "time": "2026-08-21T22:10:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:analytics:LaborAssigned:v1",
                    "data": {
                      "associate_id": "A-1001",
                      "path_id": "pack"
                    }
                  }
                },
                {
                  "name": "assignedByAgent",
                  "summary": "Associate A-1001 is assigned to the pack path by the warehouse-ops-agent over A2A, executing an approved proposal.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "5e1d9c34-7a2b-4c58-b0f6-3a8e2d1c9b47",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.assignment.LaborAssigned",
                    "subject": "A-1001",
                    "time": "2026-08-21T22:15:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:analytics:LaborAssigned:v1",
                    "data": {
                      "associate_id": "A-1001",
                      "path_id": "pack",
                      "initiated_by": {
                        "via": "a2a",
                        "proposal_id": "prop-7f3a",
                        "approved_by": "supervisor-12",
                        "agent_id": "warehouse-ops-agent"
                      }
                    }
                  }
                }
              ]
            },
            {
              "name": "LaborReassigned",
              "title": "Labor reassigned",
              "summary": "An associate's active assignment was ended in favour of another path.",
              "description": "Raised by the `LaborAssignment` aggregate when an associate's prior\nactive assignment is closed and a new one opened on a different path\n— the intra-shift move that keeps the one-ACTIVE-assignment invariant\nintact. The move is always a human call recorded here; this context\nnever decides a rebalance on its own.\n\n**Attribution (additive).** Like `LaborAssigned`, `data` carries\n`initiated_by` when the move was requested through the MCP or A2A\n`assign_labor` surface, and omits it otherwise (REST). An agent\nreallocating an associate who is already on a path raises this event,\nnot `LaborAssigned`, so the attribution must be here too.\n\n**Not on the integration topic.** Published only to the internal\nanalytics topic `warehouse.workforce.analytics` (dataschema\n`urn:warehouse:workforce-management:analytics:<EventName>:v1`).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "assignment"
                },
                {
                  "name": "workforce-management"
                }
              ],
              "payload": {
                "title": "LaborReassigned CloudEvent",
                "description": "CloudEvent for moving an associate from one path to another.",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "dataschema",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.workforce-management.assignment.LaborReassigned",
                        "x-parser-schema-id": "<anonymous-schema-116>"
                      },
                      "dataschema": {
                        "type": "string",
                        "description": "Fixed dataschema for this event.",
                        "const": "urn:warehouse:workforce-management:analytics:LaborReassigned:v1",
                        "x-parser-schema-id": "<anonymous-schema-117>"
                      },
                      "data": {
                        "type": "object",
                        "description": "The associate moved, and the paths they moved between.",
                        "required": [
                          "associate_id",
                          "from_path_id",
                          "to_path_id"
                        ],
                        "properties": {
                          "associate_id": {
                            "type": "string",
                            "description": "Identifier of the reassigned associate.",
                            "x-parser-schema-id": "<anonymous-schema-119>"
                          },
                          "from_path_id": {
                            "type": "string",
                            "description": "Process path whose active assignment was ended.",
                            "x-parser-schema-id": "<anonymous-schema-120>"
                          },
                          "to_path_id": {
                            "type": "string",
                            "description": "Process path the associate was moved onto.",
                            "x-parser-schema-id": "<anonymous-schema-121>"
                          },
                          "initiated_by": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[8].payload.allOf[1].properties.data.properties.initiated_by"
                        },
                        "x-parser-schema-id": "<anonymous-schema-118>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-115>"
                  }
                ],
                "x-parser-schema-id": "LaborReassignedEvent"
              },
              "examples": [
                {
                  "name": "movedPackToPick",
                  "summary": "Associate A-1001 is moved from pack to pick as the pick backlog grows.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "a75c1e88-3b02-4f6d-8c94-2d6b5a0f3e71",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.assignment.LaborReassigned",
                    "subject": "A-1001",
                    "time": "2026-08-22T02:20:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:analytics:LaborReassigned:v1",
                    "data": {
                      "associate_id": "A-1001",
                      "from_path_id": "pack",
                      "to_path_id": "pick"
                    }
                  }
                },
                {
                  "name": "movedByAgent",
                  "summary": "Associate A-1001 is moved from pack to pick by the warehouse-ops-agent over A2A, executing an approved proposal.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "c3a4f7d2-91be-4e60-8d15-6b2f0a9e7c13",
                    "source": "/warehouse/workforce-management",
                    "type": "com.warehouse.wes.workforce-management.assignment.LaborReassigned",
                    "subject": "A-1001",
                    "time": "2026-08-22T02:25:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-management:analytics:LaborReassigned:v1",
                    "data": {
                      "associate_id": "A-1001",
                      "from_path_id": "pack",
                      "to_path_id": "pick",
                      "initiated_by": {
                        "via": "a2a",
                        "proposal_id": "prop-7f3a",
                        "approved_by": "supervisor-12",
                        "agent_id": "warehouse-ops-agent"
                      }
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.labor-performance.events": {
      "description": "labor-performance's integration topic (its ADR 0013), CONSUMED by this\nservice — not published: key and `subject` = the associate id,\n`source=/warehouse/labor-performance`. This service consumes only\n`com.warehouse.wes.labor-performance.performance.TaskPerformanceRecorded`\nand ignores every other type. The consumer is the measured-rate cache\n(`LABOR_PERFORMANCE_MODE=kafka-cache`, the `laborperformancecache`\nadapter: a per-process consumer group replays the topic's full history\nat startup, then keeps the local mean and idle-share totals current);\nthis channel mirrors labor-performance's own apis/asyncapi.yaml\nread-only.\n",
      "subscribe": {
        "operationId": "consumeLaborPerformanceEvents",
        "summary": "Keep the local measured-rate cache current for ProposePathPlan.",
        "description": "Subscribe to labor-performance's TaskPerformanceRecorded stream.\nEvery message updates the running mean of `actual_seconds` and the\nrunning idle share for its `task_type`. `efficiency_pct` is nullable\nand unused here (never coerced to 0); `idle_seconds_before` is\nnullable (\"not observed\"; such a message contributes to the actual\ntotal only). Messages are CloudEvents 1.0 structured-mode JSON\n(dataschema\n`urn:warehouse:labor-performance:events:TaskPerformanceRecorded:v1`).\nA message that is not a valid CloudEvents 1.0 event is logged at WARN\nand skipped; the cache dedupes on `id`.\n",
        "tags": [
          {
            "name": "labor-performance",
            "description": "Consumed from the labor-performance bounded context."
          }
        ],
        "message": {
          "name": "TaskPerformanceRecorded",
          "title": "Task Performance Recorded (from labor-performance, consumed)",
          "summary": "One completed task was scored against the standard active at completion time.",
          "description": "CONSUMED, not produced. Pinned by labor-performance's\n`apis/asyncapi.yaml`: type\n`com.warehouse.wes.labor-performance.performance.TaskPerformanceRecorded`,\n`source=/warehouse/labor-performance`, subject and Kafka key = the\nassociate id. `efficiency_pct` is NULL when the task could not be\nscored (a real business fact, never coerced to 0) and\n`idle_seconds_before` is NULL when no idle gap was observed; the\nmeasured-rate cache (`laborperformancecache`) updates its\nper-`task_type` running mean of `actual_seconds` and running idle\nshare from every message.\n",
          "contentType": "application/cloudevents+json",
          "tags": [
            {
              "name": "labor-performance",
              "description": "Consumed from labor-performance."
            }
          ],
          "payload": {
            "type": "object",
            "description": "CloudEvents 1.0 envelope of labor-performance's\nTaskPerformanceRecorded, the integration payload, as consumed here\n(not composed from CloudEventBase, whose `source` is this service's\nown).\n",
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
                "enum": [
                  "1.0"
                ],
                "x-parser-schema-id": "<anonymous-schema-122>"
              },
              "id": {
                "type": "string",
                "description": "CloudEvents id; the cache's dedupe key.",
                "x-parser-schema-id": "<anonymous-schema-123>"
              },
              "source": {
                "type": "string",
                "enum": [
                  "/warehouse/labor-performance"
                ],
                "x-parser-schema-id": "<anonymous-schema-124>"
              },
              "type": {
                "type": "string",
                "const": "com.warehouse.wes.labor-performance.performance.TaskPerformanceRecorded",
                "x-parser-schema-id": "<anonymous-schema-125>"
              },
              "subject": {
                "type": "string",
                "description": "The associate id (also the Kafka key); the task id when the task could not be scored.",
                "x-parser-schema-id": "<anonymous-schema-126>"
              },
              "time": {
                "type": "string",
                "format": "date-time",
                "x-parser-schema-id": "<anonymous-schema-127>"
              },
              "datacontenttype": {
                "type": "string",
                "enum": [
                  "application/json"
                ],
                "x-parser-schema-id": "<anonymous-schema-128>"
              },
              "dataschema": {
                "type": "string",
                "description": "urn:warehouse:labor-performance:events:TaskPerformanceRecorded:v1",
                "x-parser-schema-id": "<anonymous-schema-129>"
              },
              "data": {
                "type": "object",
                "description": "Mirrors labor-performance's TaskPerformanceRecordedEventsData field-for-field.",
                "required": [
                  "task_id",
                  "task_type",
                  "actual_seconds",
                  "completed_at"
                ],
                "properties": {
                  "task_id": {
                    "type": "string",
                    "description": "fulfillment-execution's task id, an opaque foreign reference.",
                    "x-parser-schema-id": "<anonymous-schema-131>"
                  },
                  "associate_id": {
                    "type": "string",
                    "description": "The associate who completed the task; the empty string means no checked-in occupant (e.g. a robot station).",
                    "x-parser-schema-id": "<anonymous-schema-132>"
                  },
                  "task_type": {
                    "type": "string",
                    "description": "PICK, PACK, SLAM, or the empty string when the type could not be resolved.",
                    "x-parser-schema-id": "<anonymous-schema-133>"
                  },
                  "efficiency_pct": {
                    "type": "number",
                    "format": "double",
                    "nullable": true,
                    "description": "100 * standard_seconds / actual_seconds, or NULL when unscorable; never coerced to 0.",
                    "x-parser-schema-id": "<anonymous-schema-134>"
                  },
                  "actual_seconds": {
                    "type": "integer",
                    "format": "int64",
                    "description": "The measured duration; 0 means unmeasurable.",
                    "x-parser-schema-id": "<anonymous-schema-135>"
                  },
                  "idle_seconds_before": {
                    "type": "integer",
                    "format": "int64",
                    "nullable": true,
                    "description": "The idle gap immediately before this task's claim; NULL when not observed (additive field).",
                    "x-parser-schema-id": "<anonymous-schema-136>"
                  },
                  "completed_at": {
                    "type": "string",
                    "format": "date-time",
                    "description": "When the associate finished — the business time, distinct from the CloudEvents `time`.",
                    "x-parser-schema-id": "<anonymous-schema-137>"
                  }
                },
                "x-parser-schema-id": "<anonymous-schema-130>"
              }
            },
            "x-parser-schema-id": "TaskPerformanceRecordedEvent"
          },
          "examples": [
            {
              "name": "scoredPickTask",
              "summary": "A PICK task scored at 91.2% of standard after a 90s idle gap.",
              "payload": {
                "specversion": "1.0",
                "id": "7a2d5e91-3f04-4c8b-9e12-8b4a6d1c5f30",
                "source": "/warehouse/labor-performance",
                "type": "com.warehouse.wes.labor-performance.performance.TaskPerformanceRecorded",
                "subject": "assoc-4471",
                "time": "2026-09-05T11:00:00Z",
                "datacontenttype": "application/json",
                "dataschema": "urn:warehouse:labor-performance:events:TaskPerformanceRecorded:v1",
                "data": {
                  "task_id": "task-10231",
                  "associate_id": "assoc-4471",
                  "task_type": "PICK",
                  "efficiency_pct": 91.2,
                  "actual_seconds": 41,
                  "idle_seconds_before": 90,
                  "completed_at": "2026-09-05T09:30:00Z"
                }
              }
            }
          ]
        }
      }
    },
    "warehouse.process-path-management.events": {
      "description": "process-path-management's integration topic (the `Topic` constant in\n`internal/adapters/outbound/kafkacatalog/consumer.go`), CONSUMED by this\nservice, not published: key and `subject` = the path id,\n`source=/warehouse/process-path-management`. This service acts on\n`ProcessPathCreated`, `ProcessPathUpdated` and `ProcessPathDeactivated`\nand ignores every other type (`CPTScheduleChanged` included). The\nconsumer is the process-path catalogue (`PATH_CATALOGUE_SOURCE=kafka`,\nthe default; `file` is rejected at boot): a per-process, unique consumer\ngroup (prefix `workforce-management-process-path-catalogue`) replays the\ntopic's full history from the earliest offset at startup, and readiness\nwaits for that replay. Both `cmd/workforce` and `cmd/mcp` run one, so\npath ids are validated against the same catalogue. This channel mirrors\nprocess-path-management's own apis/asyncapi.yaml read-only.\n",
      "subscribe": {
        "operationId": "consumeProcessPathEvents",
        "summary": "Keep the local process-path catalogue current.",
        "description": "Upsert the path definition on Created and Updated (`path_id`,\n`match_prefix`, `required_capabilities`,\n`destination_location_role`; `direct` is decoded and discarded) and\nremove it on Deactivated. Messages are CloudEvents 1.0\nstructured-mode JSON (dataschema\n`urn:warehouse:process-path-management:events:<EventName>:v1`).\n",
        "tags": [
          {
            "name": "process-path-management",
            "description": "Consumed from the process-path-management bounded context."
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "ProcessPathCreated",
              "title": "ProcessPathCreated (from process-path-management, consumed)",
              "summary": "A process path was defined.",
              "description": "CONSUMED, not produced. Pinned by process-path-management's\n`apis/asyncapi.yaml`: type\n`com.warehouse.wes.process-path-management.processpath.ProcessPathCreated`,\n`source=/warehouse/process-path-management`, subject and Kafka key =\nthe path id.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "process-path-management",
                  "description": "Consumed from process-path-management."
                }
              ],
              "payload": {
                "type": "object",
                "description": "CloudEvents 1.0 envelope of process-path-management's ProcessPathCreated, the\nintegration payload, as consumed here.\n",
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
                    "enum": [
                      "1.0"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-138>"
                  },
                  "id": {
                    "type": "string",
                    "x-parser-schema-id": "<anonymous-schema-139>"
                  },
                  "source": {
                    "type": "string",
                    "enum": [
                      "/warehouse/process-path-management"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-140>"
                  },
                  "type": {
                    "type": "string",
                    "const": "com.warehouse.wes.process-path-management.processpath.ProcessPathCreated",
                    "x-parser-schema-id": "<anonymous-schema-141>"
                  },
                  "subject": {
                    "type": "string",
                    "description": "The path id (also the Kafka key).",
                    "x-parser-schema-id": "<anonymous-schema-142>"
                  },
                  "time": {
                    "type": "string",
                    "format": "date-time",
                    "x-parser-schema-id": "<anonymous-schema-143>"
                  },
                  "datacontenttype": {
                    "type": "string",
                    "enum": [
                      "application/json"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-144>"
                  },
                  "dataschema": {
                    "type": "string",
                    "const": "urn:warehouse:process-path-management:events:ProcessPathCreated:v1",
                    "x-parser-schema-id": "<anonymous-schema-145>"
                  },
                  "data": {
                    "type": "object",
                    "description": "The fields this service reads; the producer's payload carries more (cycle_time_p95, eligibility, intake), ignored here.",
                    "required": [
                      "path_id"
                    ],
                    "properties": {
                      "path_id": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-147>"
                      },
                      "match_prefix": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-148>"
                      },
                      "direct": {
                        "type": "boolean",
                        "description": "Decoded and discarded; absent means false.",
                        "x-parser-schema-id": "<anonymous-schema-149>"
                      },
                      "required_capabilities": {
                        "type": "array",
                        "items": {
                          "type": "string",
                          "x-parser-schema-id": "<anonymous-schema-151>"
                        },
                        "x-parser-schema-id": "<anonymous-schema-150>"
                      },
                      "destination_location_role": {
                        "type": "string",
                        "enum": [
                          "Drop",
                          "WorkCenter",
                          "Shipping"
                        ],
                        "description": "Omitted when the path declares none.",
                        "x-parser-schema-id": "<anonymous-schema-152>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-146>"
                  }
                },
                "x-parser-schema-id": "ProcessPathCreatedEvent"
              }
            },
            {
              "name": "ProcessPathUpdated",
              "title": "ProcessPathUpdated (from process-path-management, consumed)",
              "summary": "A process path definition changed.",
              "description": "CONSUMED, not produced. Pinned by process-path-management's\n`apis/asyncapi.yaml`: type\n`com.warehouse.wes.process-path-management.processpath.ProcessPathUpdated`,\n`source=/warehouse/process-path-management`, subject and Kafka key =\nthe path id.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "process-path-management",
                  "description": "Consumed from process-path-management."
                }
              ],
              "payload": {
                "type": "object",
                "description": "CloudEvents 1.0 envelope of process-path-management's ProcessPathUpdated, the\nintegration payload, as consumed here.\n",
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
                    "enum": [
                      "1.0"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-153>"
                  },
                  "id": {
                    "type": "string",
                    "x-parser-schema-id": "<anonymous-schema-154>"
                  },
                  "source": {
                    "type": "string",
                    "enum": [
                      "/warehouse/process-path-management"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-155>"
                  },
                  "type": {
                    "type": "string",
                    "const": "com.warehouse.wes.process-path-management.processpath.ProcessPathUpdated",
                    "x-parser-schema-id": "<anonymous-schema-156>"
                  },
                  "subject": {
                    "type": "string",
                    "description": "The path id (also the Kafka key).",
                    "x-parser-schema-id": "<anonymous-schema-157>"
                  },
                  "time": {
                    "type": "string",
                    "format": "date-time",
                    "x-parser-schema-id": "<anonymous-schema-158>"
                  },
                  "datacontenttype": {
                    "type": "string",
                    "enum": [
                      "application/json"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-159>"
                  },
                  "dataschema": {
                    "type": "string",
                    "const": "urn:warehouse:process-path-management:events:ProcessPathUpdated:v1",
                    "x-parser-schema-id": "<anonymous-schema-160>"
                  },
                  "data": {
                    "type": "object",
                    "description": "The fields this service reads; the producer's payload carries more (cycle_time_p95, eligibility, intake), ignored here.",
                    "required": [
                      "path_id"
                    ],
                    "properties": {
                      "path_id": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-162>"
                      },
                      "match_prefix": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-163>"
                      },
                      "direct": {
                        "type": "boolean",
                        "description": "Decoded and discarded; absent means false.",
                        "x-parser-schema-id": "<anonymous-schema-164>"
                      },
                      "required_capabilities": {
                        "type": "array",
                        "items": {
                          "type": "string",
                          "x-parser-schema-id": "<anonymous-schema-166>"
                        },
                        "x-parser-schema-id": "<anonymous-schema-165>"
                      },
                      "destination_location_role": {
                        "type": "string",
                        "enum": [
                          "Drop",
                          "WorkCenter",
                          "Shipping"
                        ],
                        "description": "Omitted when the path declares none.",
                        "x-parser-schema-id": "<anonymous-schema-167>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-161>"
                  }
                },
                "x-parser-schema-id": "ProcessPathUpdatedEvent"
              }
            },
            {
              "name": "ProcessPathDeactivated",
              "title": "ProcessPathDeactivated (from process-path-management, consumed)",
              "summary": "A process path was deactivated; it carries only the path id.",
              "description": "CONSUMED, not produced. Pinned by process-path-management's\n`apis/asyncapi.yaml`: type\n`com.warehouse.wes.process-path-management.processpath.ProcessPathDeactivated`,\n`source=/warehouse/process-path-management`, subject and Kafka key =\nthe path id.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "process-path-management",
                  "description": "Consumed from process-path-management."
                }
              ],
              "payload": {
                "type": "object",
                "description": "CloudEvents 1.0 envelope of process-path-management's ProcessPathDeactivated, the\nintegration payload, as consumed here.\n",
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
                    "enum": [
                      "1.0"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-168>"
                  },
                  "id": {
                    "type": "string",
                    "x-parser-schema-id": "<anonymous-schema-169>"
                  },
                  "source": {
                    "type": "string",
                    "enum": [
                      "/warehouse/process-path-management"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-170>"
                  },
                  "type": {
                    "type": "string",
                    "const": "com.warehouse.wes.process-path-management.processpath.ProcessPathDeactivated",
                    "x-parser-schema-id": "<anonymous-schema-171>"
                  },
                  "subject": {
                    "type": "string",
                    "description": "The path id (also the Kafka key).",
                    "x-parser-schema-id": "<anonymous-schema-172>"
                  },
                  "time": {
                    "type": "string",
                    "format": "date-time",
                    "x-parser-schema-id": "<anonymous-schema-173>"
                  },
                  "datacontenttype": {
                    "type": "string",
                    "enum": [
                      "application/json"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-174>"
                  },
                  "dataschema": {
                    "type": "string",
                    "const": "urn:warehouse:process-path-management:events:ProcessPathDeactivated:v1",
                    "x-parser-schema-id": "<anonymous-schema-175>"
                  },
                  "data": {
                    "type": "object",
                    "required": [
                      "path_id"
                    ],
                    "properties": {
                      "path_id": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-177>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-176>"
                  }
                },
                "x-parser-schema-id": "ProcessPathDeactivatedEvent"
              }
            }
          ]
        }
      }
    },
    "warehouse.warehouse-planning.events": {
      "description": "warehouse-planning's integration topic (its ADR 0023; the\n`LabourPlanTopic` constant in\n`internal/adapters/inbound/kafka/labour_plan_consumer.go`), CONSUMED by\nthis service, not published: `source=/warehouse/warehouse-planning`,\nkey and `subject` = `site_id/shift_id/path_id`. This service acts ONLY\non `LabourPlanCommitted` (ADR 0043) and, only when\n`MOVE_RECOMMENDATIONS_ENABLED` is true, `PathProjectionUpdated`\n(ADR 0049); it commits past every other type\non the topic (CapacityPlan*, Shortage/Bottleneck,\nWorkloadForecastReceived, LabourPlanDriftDetected). The consumer runs\nin `cmd/workforce` only, on the STABLE, shared consumer group of the\nrequired `LABOUR_PLAN_CONSUMER_GROUP` (chart default\n`workforce-management-labour-plans`), starting a new group at the\nearliest offset; `cmd/mcp` and `cmd/a2a` read the copy and never\nconsume. This channel mirrors warehouse-planning's own\napis/asyncapi.yaml read-only.\n",
      "subscribe": {
        "operationId": "consumeWarehousePlanningEvents",
        "summary": "Keep the local copy of the published labour plan current.",
        "description": "Upsert `labour_requirements` (one row per `site_id` stored as\n`site_code`, `shift_id`, `path_id`: `planned_heads`,\n`rate_units_per_hour`, `hours`, `heads_source`, `version`) only when\nthe message's `version` is greater than the stored one; an equal or\nlower version is a no-op. The claim on the CloudEvents `id` and the\nupsert commit in one transaction, so a redelivery is a no-op.\n`installed_stations` and the optional `shift_start` are part of\nthe contract but not kept. A message that is not a valid CloudEvents 1.0 event or that\nbreaks the contract (missing site/shift/path or planned_heads,\nnegative heads, version < 1) is dead-lettered to\n`warehouse.warehouse-planning.events.dlq` and committed past. Read by\nPOST /paths/{pathId}/plan-proposals (no charge + shiftId) and shown\nas `requiredHeads` on staffing-gap and committed plan lines.\n",
        "tags": [
          {
            "name": "warehouse-planning",
            "description": "Consumed from the warehouse-planning bounded context."
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "LabourPlanCommitted",
              "title": "Labour Plan Committed (from warehouse-planning, consumed)",
              "summary": "The heads the demand requires on one path for a site's shift.",
              "description": "CONSUMED, not produced (ADR 0043). Pinned by warehouse-planning ADR\n0023 decision 2: type\n`com.warehouse.wes.warehouse-planning.labourplan.LabourPlanCommitted`,\n`source=/warehouse/warehouse-planning`, subject and Kafka key\n`site_id/shift_id/path_id`, dataschema\n`urn:warehouse:warehouse-planning:events:LabourPlanCommitted:v1`.\n`version` grows by 1 per accepted change of the key.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "warehouse-planning",
                  "description": "Consumed from warehouse-planning."
                }
              ],
              "payload": {
                "type": "object",
                "description": "CloudEvents 1.0 envelope of warehouse-planning's LabourPlanCommitted,\nas consumed here (not composed from CloudEventBase, whose `source` is\nthis service's own). Snake_case data, pinned by warehouse-planning\nADR 0023 decision 2.\n",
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
                    "enum": [
                      "1.0"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-178>"
                  },
                  "id": {
                    "type": "string",
                    "description": "CloudEvents id; the consumer's claim (dedupe) key.",
                    "x-parser-schema-id": "<anonymous-schema-179>"
                  },
                  "source": {
                    "type": "string",
                    "enum": [
                      "/warehouse/warehouse-planning"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-180>"
                  },
                  "type": {
                    "type": "string",
                    "const": "com.warehouse.wes.warehouse-planning.labourplan.LabourPlanCommitted",
                    "x-parser-schema-id": "<anonymous-schema-181>"
                  },
                  "subject": {
                    "type": "string",
                    "description": "site_id/shift_id/path_id (also the Kafka key).",
                    "x-parser-schema-id": "<anonymous-schema-182>"
                  },
                  "time": {
                    "type": "string",
                    "format": "date-time",
                    "x-parser-schema-id": "<anonymous-schema-183>"
                  },
                  "datacontenttype": {
                    "type": "string",
                    "enum": [
                      "application/json"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-184>"
                  },
                  "dataschema": {
                    "type": "string",
                    "description": "urn:warehouse:warehouse-planning:events:LabourPlanCommitted:v1",
                    "x-parser-schema-id": "<anonymous-schema-185>"
                  },
                  "data": {
                    "type": "object",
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
                        "minLength": 1,
                        "description": "The facility-layout site code (ADR 0035); stored here as site_code.",
                        "x-parser-schema-id": "<anonymous-schema-187>"
                      },
                      "shift_id": {
                        "type": "string",
                        "minLength": 1,
                        "x-parser-schema-id": "<anonymous-schema-188>"
                      },
                      "path_id": {
                        "type": "string",
                        "minLength": 1,
                        "x-parser-schema-id": "<anonymous-schema-189>"
                      },
                      "planned_heads": {
                        "type": "integer",
                        "minimum": 0,
                        "description": "The heads the demand requires; the proposal's proposedHeads when no charge is sent.",
                        "x-parser-schema-id": "<anonymous-schema-190>"
                      },
                      "rate_units_per_hour": {
                        "type": "number",
                        "format": "double",
                        "exclusiveMinimum": 0,
                        "x-parser-schema-id": "<anonymous-schema-191>"
                      },
                      "hours": {
                        "type": "number",
                        "format": "double",
                        "exclusiveMinimum": 0,
                        "x-parser-schema-id": "<anonymous-schema-192>"
                      },
                      "installed_stations": {
                        "type": "integer",
                        "minimum": 0,
                        "description": "Not kept by this service; at least planned_heads.",
                        "x-parser-schema-id": "<anonymous-schema-193>"
                      },
                      "shift_start": {
                        "type": "string",
                        "format": "date-time",
                        "description": "OPTIONAL; may be absent. Not kept by this service.",
                        "x-parser-schema-id": "<anonymous-schema-194>"
                      },
                      "heads_source": {
                        "type": "string",
                        "enum": [
                          "request",
                          "forecast"
                        ],
                        "x-parser-schema-id": "<anonymous-schema-195>"
                      },
                      "version": {
                        "type": "integer",
                        "minimum": 1,
                        "description": "+1 per accepted change of the key; the copy applies only a greater version.",
                        "x-parser-schema-id": "<anonymous-schema-196>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-186>"
                  }
                },
                "x-parser-schema-id": "LabourPlanCommittedEvent"
              },
              "examples": [
                {
                  "name": "forecastDayShift",
                  "summary": "Six heads required on PICK for the WH1 day shift (with shift_start).",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7f1c2a9e-3b4d-4e5f-8a6b-1c2d3e4f5a6b",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.labourplan.LabourPlanCommitted",
                    "subject": "WH1/2026-11-18-day/PICK",
                    "time": "2026-11-18T05:30:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:LabourPlanCommitted:v1",
                    "data": {
                      "site_id": "WH1",
                      "shift_id": "2026-11-18-day",
                      "path_id": "PICK",
                      "planned_heads": 6,
                      "rate_units_per_hour": 120,
                      "hours": 8,
                      "installed_stations": 10,
                      "shift_start": "2026-11-18T06:00:00Z",
                      "heads_source": "forecast",
                      "version": 2
                    }
                  }
                },
                {
                  "name": "requestNightShiftNoShiftStart",
                  "summary": "Zero heads requested on PACK for the night shift (shift_start absent).",
                  "payload": {
                    "specversion": "1.0",
                    "id": "0b9d8c7e-6f5a-4b3c-9d2e-1f0a9b8c7d6e",
                    "source": "/warehouse/warehouse-planning",
                    "type": "com.warehouse.wes.warehouse-planning.labourplan.LabourPlanCommitted",
                    "subject": "WH1/2026-11-18-night/PACK",
                    "time": "2026-11-18T17:30:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:warehouse-planning:events:LabourPlanCommitted:v1",
                    "data": {
                      "site_id": "WH1",
                      "shift_id": "2026-11-18-night",
                      "path_id": "PACK",
                      "planned_heads": 0,
                      "rate_units_per_hour": 45.5,
                      "hours": 7.5,
                      "installed_stations": 4,
                      "heads_source": "request",
                      "version": 1
                    }
                  }
                }
              ]
            },
            {
              "name": "PathProjectionUpdated",
              "title": "Path projection updated (consumed)",
              "summary": "warehouse-planning's projection of one path at one instant.",
              "description": "CONSUMED, not published (warehouse-planning ADR 0031); read only when\n`MOVE_RECOMMENDATIONS_ENABLED` is true (ADR 0049). A snapshot keyed\n`<site_id>/<path_id>`: applied only when `version` is greater than the\nstored one. A payload missing a required member is dead-lettered.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "warehouse-planning",
                  "description": "Consumed from the warehouse-planning bounded context."
                }
              ],
              "payload": {
                "title": "PathProjectionUpdated CloudEvent (consumed)",
                "description": "The members of warehouse-planning's event this service reads.",
                "allOf": [
                  "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "required": [
                      "type",
                      "data"
                    ],
                    "properties": {
                      "type": {
                        "type": "string",
                        "description": "Fixed type for this event.",
                        "const": "com.warehouse.wes.warehouse-planning.shiftprojection.PathProjectionUpdated",
                        "x-parser-schema-id": "<anonymous-schema-198>"
                      },
                      "data": {
                        "type": "object",
                        "description": "One path's projection.",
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
                            "description": "Site code.",
                            "x-parser-schema-id": "<anonymous-schema-200>"
                          },
                          "path_id": {
                            "type": "string",
                            "description": "Canonical process-path id.",
                            "x-parser-schema-id": "<anonymous-schema-201>"
                          },
                          "state": {
                            "type": "string",
                            "description": "OK, AT_RISK, UNKNOWN or STALE.",
                            "x-parser-schema-id": "<anonymous-schema-202>"
                          },
                          "working_heads": {
                            "type": "integer",
                            "description": "Heads working the path.",
                            "x-parser-schema-id": "<anonymous-schema-203>"
                          },
                          "required_heads": {
                            "type": "integer",
                            "description": "Heads needed to make every cutoff that is not already late.",
                            "x-parser-schema-id": "<anonymous-schema-204>"
                          },
                          "backlog_units": {
                            "type": "integer",
                            "description": "Open work units.",
                            "x-parser-schema-id": "<anonymous-schema-205>"
                          },
                          "earliest_at_risk_cutoff": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Earliest cutoff projected to be missed.",
                            "x-parser-schema-id": "<anonymous-schema-206>"
                          },
                          "evaluated_at": {
                            "type": "string",
                            "format": "date-time",
                            "description": "When the projection was computed.",
                            "x-parser-schema-id": "<anonymous-schema-207>"
                          },
                          "version": {
                            "type": "integer",
                            "format": "int64",
                            "description": "Grows with every evaluation of the path.",
                            "x-parser-schema-id": "<anonymous-schema-208>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-199>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-197>"
                  }
                ],
                "x-parser-schema-id": "PathProjectionUpdatedEvent"
              }
            }
          ]
        }
      }
    },
    "warehouse.workforce-scheduling.events": {
      "description": "workforce-scheduling's integration topic (its ADR 0009; the\n`QualificationTopic` and `WorkRuleTopic` constants in\n`internal/adapters/inbound/kafka/qualification_consumer.go` and\n`work_rule_consumer.go`), CONSUMED by this service, not published:\n`source=/warehouse/workforce-scheduling`. Key and `subject` = the associate\nid for the qualification messages and the site code for\n`WorkRulePolicyChanged`. TWO consumers read the topic, each on its own\ngroup, and each commits past every type it does not act on: the\nqualification consumer acts ONLY on `QualificationGranted` and\n`QualificationRevoked` (ADR 0047), the work-rule consumer ONLY on\n`WorkRulePolicyChanged` (ADR 0051). The other types of the topic\n(`ShiftScheduled`, `ShiftCancelled`, `SchedulePublished`,\n`AssociateScheduled`, `AssociateUnscheduled`, `CoverageGapDetected`,\n`ScheduleAdherenceMissed`, `TimeOffApproved`, `FlexOfferOpened`,\n`FlexOfferAccepted`, `FlexOfferClosed`) are deliberately ignored.\nBoth consumers run in `cmd/workforce` only, on STABLE, shared consumer\ngroups: the OPTIONAL `QUALIFICATION_CONSUMER_GROUP` and the OPTIONAL\n`WORK_RULE_CONSUMER_GROUP` (unset = that consumer is off), starting a new\ngroup at the earliest offset; `cmd/mcp` and `cmd/a2a` read the copies and\nnever consume. This channel mirrors workforce-scheduling's own\napis/asyncapi.yaml read-only, which is pinned in `contracts/pinned.json`.\n\nThe operation below describes the qualification consumer; the work-rule\nconsumer is described in the description of `WorkRulePolicyChanged`.\n",
      "subscribe": {
        "operationId": "consumeWorkforceSchedulingEvents",
        "summary": "Keep the local copies of the associates' qualifications and of the sites' work-rule policy current.",
        "description": "Upsert `associate_qualifications` (one row per `associate_id` and\n`qualification`, the name compared byte for byte: never trimmed,\nnever case-folded, never normalised) only when the message's\n`version` is greater than the one held FOR THAT NAME; an equal or lower\nversion is a no-op. `version` belongs to the producer's whole work\nprofile, so a lower-versioned grant of another name is still news and\nthe versions received are not consecutive. A `QualificationRevoked`\nthat arrives before its grant is stored as a tombstone at its version:\na later grant of a lower or equal version is refused, a higher one\ngrants again. A qualification expires by its dates: nothing is\npublished when `valid_until` passes, and the AssignLabor gate compares\nthe window (both ends inclusive; `valid_until` absent = does not\nexpire) with the UTC day of its clock, an interim limit until the\ngate takes the shift's local date (ADR 0047). The claim on the\nCloudEvents `id` and the upsert commit in one transaction, so a\nredelivery is a no-op. A message that is not a valid CloudEvents 1.0\nevent or that breaks the contract (a `dataschema` other than the v1\nURN of its own type, a subject that is not the associate id, a name or\nan associate id that is not 1-64 bytes of text without a control\ncharacter or U+FFFD, a version outside 1..2147483647, a grant without\na valid `valid_from`, an inverted window) is dead-lettered at once to\n`warehouse.workforce-scheduling.events.dlq`, counted as poison and\ncommitted past. A failure that is not the message's fault (the\ndatabase is unreachable) is retried with a capped backoff and the\noffset stays uncommitted: it is never dead-lettered. Read by the AssignLabor gate\n(POST /associates/{id}/assignments), which accepts the union of this\ncopy and the deprecated certification list.\n",
        "tags": [
          {
            "name": "workforce-scheduling",
            "description": "Consumed from the workforce-scheduling bounded context."
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "QualificationGranted",
              "title": "Qualification Granted (from workforce-scheduling, consumed)",
              "summary": "A qualification was granted to an associate, or its window was renewed.",
              "description": "CONSUMED, not produced (ADR 0047). Pinned by workforce-scheduling's\napis/asyncapi.yaml: type\n`com.warehouse.wms.workforce-scheduling.associate.QualificationGranted`\n(the producer's subdomain segment is `wms`),\n`source=/warehouse/workforce-scheduling`, subject and Kafka key = the\nassociate id, dataschema\n`urn:warehouse:workforce-scheduling:events:QualificationGranted:v1`.\nThe full window of one qualification and the `version` of the\nassociate's work profile after the command.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "workforce-scheduling",
                  "description": "Consumed from workforce-scheduling."
                }
              ],
              "payload": {
                "type": "object",
                "description": "CloudEvents 1.0 envelope of workforce-scheduling's QualificationGranted, as consumed\nhere (not composed from CloudEventBase, whose `source` is this\nservice's own). Snake_case data, pinned by workforce-scheduling's\napis/asyncapi.yaml.\n",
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
                    "enum": [
                      "1.0"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-209>"
                  },
                  "id": {
                    "type": "string",
                    "minLength": 1,
                    "description": "CloudEvents id; the consumer's claim (dedupe) key.",
                    "x-parser-schema-id": "<anonymous-schema-210>"
                  },
                  "source": {
                    "type": "string",
                    "enum": [
                      "/warehouse/workforce-scheduling"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-211>"
                  },
                  "type": {
                    "type": "string",
                    "const": "com.warehouse.wms.workforce-scheduling.associate.QualificationGranted",
                    "x-parser-schema-id": "<anonymous-schema-212>"
                  },
                  "subject": {
                    "type": "string",
                    "minLength": 1,
                    "description": "The associate id (also the Kafka key).",
                    "x-parser-schema-id": "<anonymous-schema-213>"
                  },
                  "time": {
                    "type": "string",
                    "format": "date-time",
                    "x-parser-schema-id": "<anonymous-schema-214>"
                  },
                  "datacontenttype": {
                    "type": "string",
                    "enum": [
                      "application/json"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-215>"
                  },
                  "dataschema": {
                    "type": "string",
                    "description": "urn:warehouse:workforce-scheduling:events:QualificationGranted:v1",
                    "x-parser-schema-id": "<anonymous-schema-216>"
                  },
                  "data": {
                    "type": "object",
                    "required": [
                      "associate_id",
                      "qualification",
                      "valid_from",
                      "version",
                      "occurred_at"
                    ],
                    "properties": {
                      "associate_id": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 64,
                        "description": "The opaque id of the associate; equal to the subject.",
                        "x-parser-schema-id": "<anonymous-schema-218>"
                      },
                      "qualification": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 64,
                        "description": "The qualification name, the certification string of this context. Compared byte for byte, case included; never trimmed or folded.",
                        "x-parser-schema-id": "<anonymous-schema-219>"
                      },
                      "valid_from": {
                        "type": "string",
                        "format": "date",
                        "description": "The first valid day, YYYY-MM-DD, inclusive.",
                        "x-parser-schema-id": "<anonymous-schema-220>"
                      },
                      "valid_until": {
                        "type": "string",
                        "format": "date",
                        "description": "The last valid day, YYYY-MM-DD, inclusive. Absent when the qualification does not expire.",
                        "x-parser-schema-id": "<anonymous-schema-221>"
                      },
                      "version": {
                        "type": "integer",
                        "minimum": 2,
                        "description": "The version of the producer's work profile after the command; the copy applies it only when greater than the one held for that name.",
                        "x-parser-schema-id": "<anonymous-schema-222>"
                      },
                      "occurred_at": {
                        "type": "string",
                        "format": "date-time",
                        "description": "Not kept by this service.",
                        "x-parser-schema-id": "<anonymous-schema-223>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-217>"
                  }
                },
                "x-parser-schema-id": "QualificationGrantedEvent"
              },
              "examples": [
                {
                  "name": "granted",
                  "payload": {
                    "specversion": "1.0",
                    "id": "9f7c2a1e-4b3d-4c5a-8e6f-1a2b3c4d5e04",
                    "source": "/warehouse/workforce-scheduling",
                    "type": "com.warehouse.wms.workforce-scheduling.associate.QualificationGranted",
                    "subject": "EMP-1042",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-scheduling:events:QualificationGranted:v1",
                    "time": "2026-12-01T13:00:00Z",
                    "data": {
                      "associate_id": "EMP-1042",
                      "qualification": "forklift",
                      "valid_from": "2026-12-01",
                      "valid_until": "2027-11-30",
                      "version": 2,
                      "occurred_at": "2026-12-01T13:00:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "QualificationRevoked",
              "title": "Qualification Revoked (from workforce-scheduling, consumed)",
              "summary": "A qualification was taken away from an associate.",
              "description": "CONSUMED, not produced (ADR 0047). Pinned by workforce-scheduling's\napis/asyncapi.yaml: type\n`com.warehouse.wms.workforce-scheduling.associate.QualificationRevoked`,\n`source=/warehouse/workforce-scheduling`, subject and Kafka key = the\nassociate id, dataschema\n`urn:warehouse:workforce-scheduling:events:QualificationRevoked:v1`.\nIt carries no window; revoked or expired, the qualification is removed.\nWhen it arrives before its grant it is kept as a tombstone.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "workforce-scheduling",
                  "description": "Consumed from workforce-scheduling."
                }
              ],
              "payload": {
                "type": "object",
                "description": "CloudEvents 1.0 envelope of workforce-scheduling's QualificationRevoked, as consumed\nhere (not composed from CloudEventBase, whose `source` is this\nservice's own). Snake_case data, pinned by workforce-scheduling's\napis/asyncapi.yaml.\n",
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
                    "enum": [
                      "1.0"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-224>"
                  },
                  "id": {
                    "type": "string",
                    "minLength": 1,
                    "description": "CloudEvents id; the consumer's claim (dedupe) key.",
                    "x-parser-schema-id": "<anonymous-schema-225>"
                  },
                  "source": {
                    "type": "string",
                    "enum": [
                      "/warehouse/workforce-scheduling"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-226>"
                  },
                  "type": {
                    "type": "string",
                    "const": "com.warehouse.wms.workforce-scheduling.associate.QualificationRevoked",
                    "x-parser-schema-id": "<anonymous-schema-227>"
                  },
                  "subject": {
                    "type": "string",
                    "minLength": 1,
                    "description": "The associate id (also the Kafka key).",
                    "x-parser-schema-id": "<anonymous-schema-228>"
                  },
                  "time": {
                    "type": "string",
                    "format": "date-time",
                    "x-parser-schema-id": "<anonymous-schema-229>"
                  },
                  "datacontenttype": {
                    "type": "string",
                    "enum": [
                      "application/json"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-230>"
                  },
                  "dataschema": {
                    "type": "string",
                    "description": "urn:warehouse:workforce-scheduling:events:QualificationRevoked:v1",
                    "x-parser-schema-id": "<anonymous-schema-231>"
                  },
                  "data": {
                    "type": "object",
                    "required": [
                      "associate_id",
                      "qualification",
                      "version",
                      "occurred_at"
                    ],
                    "properties": {
                      "associate_id": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 64,
                        "description": "The opaque id of the associate; equal to the subject.",
                        "x-parser-schema-id": "<anonymous-schema-233>"
                      },
                      "qualification": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 64,
                        "description": "The qualification name, the certification string of this context. Compared byte for byte, case included; never trimmed or folded.",
                        "x-parser-schema-id": "<anonymous-schema-234>"
                      },
                      "version": {
                        "type": "integer",
                        "minimum": 2,
                        "description": "The version of the producer's work profile after the command; the copy applies it only when greater than the one held for that name.",
                        "x-parser-schema-id": "<anonymous-schema-235>"
                      },
                      "occurred_at": {
                        "type": "string",
                        "format": "date-time",
                        "description": "Not kept by this service.",
                        "x-parser-schema-id": "<anonymous-schema-236>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-232>"
                  }
                },
                "x-parser-schema-id": "QualificationRevokedEvent"
              },
              "examples": [
                {
                  "name": "revoked",
                  "payload": {
                    "specversion": "1.0",
                    "id": "9f7c2a1e-4b3d-4c5a-8e6f-1a2b3c4d5e07",
                    "source": "/warehouse/workforce-scheduling",
                    "type": "com.warehouse.wms.workforce-scheduling.associate.QualificationRevoked",
                    "subject": "EMP-1042",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-scheduling:events:QualificationRevoked:v1",
                    "time": "2026-12-01T16:00:00Z",
                    "data": {
                      "associate_id": "EMP-1042",
                      "qualification": "Pick-Ünï",
                      "version": 5,
                      "occurred_at": "2026-12-01T16:00:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "WorkRulePolicyChanged",
              "title": "Work Rule Policy Changed (from workforce-scheduling, consumed)",
              "summary": "The work rules of a site were defined, or changed.",
              "description": "CONSUMED, not produced (ADR 0051). Pinned by workforce-scheduling's\napis/asyncapi.yaml: type\n`com.warehouse.wms.workforce-scheduling.workrulepolicy.WorkRulePolicyChanged`\n(the producer's subdomain segment is `wms`, its entity segment one word),\n`source=/warehouse/workforce-scheduling`, subject and Kafka key = the site\ncode, dataschema\n`urn:warehouse:workforce-scheduling:events:WorkRulePolicyChanged:v1`. The\nwhole policy of the site and the `version` the command produced.\n\nThe work-rule consumer (`cmd/workforce` only, group\n`WORK_RULE_CONSUMER_GROUP`, optional: unset = off) keeps ONE value per\nsite, `max_shift_minutes`, in `site_work_rule_policy`, only when the\nmessage's `version` is greater than the one held for that site (the\nsite compared byte for byte); an equal or lower version is a no-op. The\nclaim on the CloudEvents `id` and the upsert commit in one transaction,\nso a redelivery is a no-op. The other four values are required by the\nproducer and deliberately not read or kept. A message that is not a valid\nCloudEvents 1.0 event or that breaks the contract (a `dataschema` other\nthan the v1 URN of its own type, a subject that is not the site, a site\nthat is not 1-64 bytes of text without a control character or U+FFFD, a\n`max_shift_minutes` outside the producer's documented 60..960, a version\noutside 1..2147483647) is dead-lettered at once to\n`warehouse.workforce-scheduling.events.dlq`, counted as poison and\ncommitted past; a failure that is not the message's fault (the database is\nunreachable) is retried with a capped backoff, never dead-lettered.\n\nThe value is the per-shift hours cap of the site: the policy is\nauthoritative when this context holds one for the site, including when it\nis larger than `MAX_HOURS_PER_SHIFT`; that environment variable is the\nfallback for a site with no policy and for an associate with no\n`siteCode`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "workforce-scheduling",
                  "description": "Consumed from workforce-scheduling."
                }
              ],
              "payload": {
                "type": "object",
                "description": "CloudEvents 1.0 envelope of workforce-scheduling's WorkRulePolicyChanged, as\nconsumed here (not composed from CloudEventBase, whose `source` is this\nservice's own). Snake_case data, pinned by workforce-scheduling's\napis/asyncapi.yaml.\n",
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
                    "enum": [
                      "1.0"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-237>"
                  },
                  "id": {
                    "type": "string",
                    "minLength": 1,
                    "description": "CloudEvents id; the consumer's claim (dedupe) key.",
                    "x-parser-schema-id": "<anonymous-schema-238>"
                  },
                  "source": {
                    "type": "string",
                    "enum": [
                      "/warehouse/workforce-scheduling"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-239>"
                  },
                  "type": {
                    "type": "string",
                    "const": "com.warehouse.wms.workforce-scheduling.workrulepolicy.WorkRulePolicyChanged",
                    "x-parser-schema-id": "<anonymous-schema-240>"
                  },
                  "subject": {
                    "type": "string",
                    "minLength": 1,
                    "description": "The site code (also the Kafka key).",
                    "x-parser-schema-id": "<anonymous-schema-241>"
                  },
                  "time": {
                    "type": "string",
                    "format": "date-time",
                    "x-parser-schema-id": "<anonymous-schema-242>"
                  },
                  "datacontenttype": {
                    "type": "string",
                    "enum": [
                      "application/json"
                    ],
                    "x-parser-schema-id": "<anonymous-schema-243>"
                  },
                  "dataschema": {
                    "type": "string",
                    "description": "urn:warehouse:workforce-scheduling:events:WorkRulePolicyChanged:v1",
                    "x-parser-schema-id": "<anonymous-schema-244>"
                  },
                  "data": {
                    "type": "object",
                    "required": [
                      "site",
                      "max_shift_minutes",
                      "min_rest_minutes",
                      "max_weekly_minutes",
                      "max_consecutive_days",
                      "publish_notice_days",
                      "version",
                      "occurred_at"
                    ],
                    "properties": {
                      "site": {
                        "type": "string",
                        "minLength": 1,
                        "maxLength": 64,
                        "description": "The site code (1 to 64 bytes); equal to the subject. Compared byte for byte.",
                        "x-parser-schema-id": "<anonymous-schema-246>"
                      },
                      "max_shift_minutes": {
                        "type": "integer",
                        "minimum": 60,
                        "maximum": 960,
                        "description": "The longest shift the site accepts, in minutes. Kept; it is the per-shift hours cap of the site (minutes / 60 hours). A value outside 60..960, the producer's documented range, is dead-lettered.",
                        "x-parser-schema-id": "<anonymous-schema-247>"
                      },
                      "min_rest_minutes": {
                        "type": "integer",
                        "minimum": 0,
                        "maximum": 2880,
                        "description": "Not kept by this service.",
                        "x-parser-schema-id": "<anonymous-schema-248>"
                      },
                      "max_weekly_minutes": {
                        "type": "integer",
                        "minimum": 60,
                        "maximum": 10080,
                        "description": "Not kept by this service.",
                        "x-parser-schema-id": "<anonymous-schema-249>"
                      },
                      "max_consecutive_days": {
                        "type": "integer",
                        "minimum": 1,
                        "maximum": 31,
                        "description": "Not kept by this service.",
                        "x-parser-schema-id": "<anonymous-schema-250>"
                      },
                      "publish_notice_days": {
                        "type": "integer",
                        "minimum": 0,
                        "maximum": 60,
                        "description": "Not kept by this service.",
                        "x-parser-schema-id": "<anonymous-schema-251>"
                      },
                      "version": {
                        "type": "integer",
                        "minimum": 1,
                        "description": "The version of the policy after the command; the copy applies it only when greater than the one held for the site.",
                        "x-parser-schema-id": "<anonymous-schema-252>"
                      },
                      "occurred_at": {
                        "type": "string",
                        "format": "date-time",
                        "description": "Not kept by this service.",
                        "x-parser-schema-id": "<anonymous-schema-253>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-245>"
                  }
                },
                "x-parser-schema-id": "WorkRulePolicyChangedEvent"
              },
              "examples": [
                {
                  "name": "defined",
                  "payload": {
                    "specversion": "1.0",
                    "id": "9f7c2a1e-4b3d-4c5a-8e6f-1a2b3c4d5e08",
                    "source": "/warehouse/workforce-scheduling",
                    "type": "com.warehouse.wms.workforce-scheduling.workrulepolicy.WorkRulePolicyChanged",
                    "subject": "WH1",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:workforce-scheduling:events:WorkRulePolicyChanged:v1",
                    "time": "2026-12-01T12:00:00Z",
                    "data": {
                      "site": "WH1",
                      "max_shift_minutes": 600,
                      "min_rest_minutes": 660,
                      "max_weekly_minutes": 2880,
                      "max_consecutive_days": 6,
                      "publish_notice_days": 14,
                      "version": 1,
                      "occurred_at": "2026-12-01T12:00:00Z"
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
      "ShiftPlanCommitted": "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0]",
      "AssociateShiftStartedIntegration": "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[1]",
      "AssociateShiftEndedIntegration": "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[2]",
      "PathHeadcountSampled": "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[3]",
      "PathProjectionUpdated": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[1]",
      "LabourMoveRecommended": "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[4]",
      "ShiftPlanCommittedAnalytics": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[0]",
      "ShiftPlanProposed": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[1]",
      "PathUnderstaffed": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[2]",
      "AssociateShiftStarted": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[3]",
      "AssociateCertified": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[4]",
      "AssociateBreakStarted": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[5]",
      "AssociateBreakEnded": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[6]",
      "AssociateShiftEnded": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[7]",
      "LaborAssigned": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[8]",
      "LaborReassigned": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[9]",
      "TaskPerformanceRecorded": "$ref:$.channels.warehouse.labor-performance.events.subscribe.message",
      "ProcessPathCreated": "$ref:$.channels.warehouse.process-path-management.events.subscribe.message.oneOf[0]",
      "ProcessPathUpdated": "$ref:$.channels.warehouse.process-path-management.events.subscribe.message.oneOf[1]",
      "ProcessPathDeactivated": "$ref:$.channels.warehouse.process-path-management.events.subscribe.message.oneOf[2]",
      "LabourPlanCommitted": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0]",
      "QualificationGranted": "$ref:$.channels.warehouse.workforce-scheduling.events.subscribe.message.oneOf[0]",
      "QualificationRevoked": "$ref:$.channels.warehouse.workforce-scheduling.events.subscribe.message.oneOf[1]",
      "WorkRulePolicyChanged": "$ref:$.channels.warehouse.workforce-scheduling.events.subscribe.message.oneOf[2]"
    },
    "schemas": {
      "CloudEventBase": "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload.allOf[0]",
      "ShiftPlanCommittedEvent": "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[0].payload",
      "ShiftPlanCommittedAnalyticsEvent": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[0].payload",
      "ShiftPlanProposedEvent": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[1].payload",
      "PathUnderstaffedEvent": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[2].payload",
      "AssociateShiftStartedEvent": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[3].payload",
      "AssociateCertifiedEvent": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[4].payload",
      "AssociateBreakStartedEvent": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[5].payload",
      "AssociateBreakEndedEvent": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[6].payload",
      "AssociateShiftEndedEvent": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[7].payload",
      "AssociateShiftStartedIntegrationEvent": "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[1].payload",
      "AssociateShiftEndedIntegrationEvent": "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[2].payload",
      "PathHeadcountSampledEvent": "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[3].payload",
      "PathProjectionUpdatedEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[1].payload",
      "LabourMoveRecommendedEvent": "$ref:$.channels.warehouse.workforce.events.subscribe.message.oneOf[4].payload",
      "InitiatedBy": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[8].payload.allOf[1].properties.data.properties.initiated_by",
      "LaborAssignedEvent": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[8].payload",
      "LaborReassignedEvent": "$ref:$.channels.warehouse.workforce.analytics.subscribe.message.oneOf[9].payload",
      "TaskPerformanceRecordedEvent": "$ref:$.channels.warehouse.labor-performance.events.subscribe.message.payload",
      "ProcessPathCreatedEvent": "$ref:$.channels.warehouse.process-path-management.events.subscribe.message.oneOf[0].payload",
      "ProcessPathUpdatedEvent": "$ref:$.channels.warehouse.process-path-management.events.subscribe.message.oneOf[1].payload",
      "ProcessPathDeactivatedEvent": "$ref:$.channels.warehouse.process-path-management.events.subscribe.message.oneOf[2].payload",
      "LabourPlanCommittedEvent": "$ref:$.channels.warehouse.warehouse-planning.events.subscribe.message.oneOf[0].payload",
      "QualificationGrantedEvent": "$ref:$.channels.warehouse.workforce-scheduling.events.subscribe.message.oneOf[0].payload",
      "WorkRulePolicyChangedEvent": "$ref:$.channels.warehouse.workforce-scheduling.events.subscribe.message.oneOf[2].payload",
      "QualificationRevokedEvent": "$ref:$.channels.warehouse.workforce-scheduling.events.subscribe.message.oneOf[1].payload"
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
  