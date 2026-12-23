
    const schema = {
  "asyncapi": "2.6.0",
  "info": {
    "title": "exception-management Domain Events",
    "version": "1.0.0",
    "contact": {
      "name": "exception-management maintainers",
      "url": "https://github.com/IQVO/exception-management",
      "email": "exception-management@iqvo.example.com"
    },
    "license": {
      "name": "UNLICENSED"
    },
    "description": "Event catalog for the **exception-management** bounded context (WES\nsubdomain): the Problem Solve lifecycle (ADR 0001, ADR 0002). Every case\nis opened by a fact another context published; this service owns the\ntriage, assignment, SLA and resolution of that case, never the producer's\nown state.\n\n**Published.** The `ExceptionCase` aggregate raises six events and the\n`ExceptionPolicy` aggregate one, all published to\n`warehouse.exception-management.events` through a **transactional\noutbox**: the aggregate row and its already-encoded events are written in\nONE database transaction and a relay drains them to Kafka (at-least-once;\nthe CloudEvents `id` is stored with the outbox row, so a retry republishes\nthe same `id`). Kafka key = case id (source type for the policy event), so\none case's history stays ordered on one partition.\n\n**Consumed (ADR 0003, 0006, 0010, 0011, 0012).** Exception facts from ten\nsibling contexts: fulfillment-execution (`TaskCPTMissed`, `PackageDiverted`,\n`WeightDiscrepancyDetected`), wes-work-planning\n(`BacklogThresholdBreached`), network-fulfillment\n(`AcknowledgementDeadlineAtRisk`, `OrphanedHoldCancelled`),\norder-management (`OrderRepromised`, correlation for auto-resolve only),\nreturns-processing (`UnexpectedReturnReceived`), inbound-receiving\n(`CartonDiscrepancyRaised`, routed by `kind`, ADR 0006),\ninventory-storage (`DiscrepancyDetected`, `ItemUnlocated`, and — under a\nsecond consumer group, ADR 0012 — `StockHeld`, `StockReleased`,\n`StockDispositioned`: one case per held unit, auto-resolved when the\nhold ends),\nyard-management (`VisitRejected`, `SealExceptionRaised`,\n`TrailerDwellExceeded`, `YardCheckClosed` — one case per\ndiscrepancy, ADR 0010), dock-scheduling\n(`DockAppointmentNoShow`, ADR 0010) and outbound-shipping\n(`PackageMissedLoad`, ADR 0011). Each consumed message opens or\ntouches exactly one open case per dedup key (source type, source subject,\nsite); the source payload is frozen on the case, never re-fetched,\nexcept StagedHoldShortfall, whose open case records the latest\nshortfall's payload (ADR 0018). The\nconsumed messages below are the producers' own contracts, restated here\nand never imported.\n\n**Envelope (mandatory).** CloudEvents 1.0, structured content mode, Kafka\nheader `content-type: application/cloudevents+json; charset=UTF-8`.\n`specversion`, `id`, `source` (`/warehouse/exception-management`), `type`,\n`subject` (the case id; the source type for the policy event), `time`,\n`datacontenttype` (`application/json`) and `dataschema`\n(`urn:warehouse:exception-management:events:<EventName>:v1`) are all\nrequired. Kafka key = the subject. Type =\n`com.warehouse.wes.exception-management.<entity>.<EventName>`. A breaking\npayload change is a new `.v2` type, never a mutation.\n"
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
      "name": "exception-management",
      "description": "The exception-management bounded context (WES subdomain)."
    },
    {
      "name": "exceptioncase",
      "description": "Events raised by the ExceptionCase aggregate."
    },
    {
      "name": "exceptionpolicy",
      "description": "Events raised by the ExceptionPolicy aggregate."
    },
    {
      "name": "analytics",
      "description": "The analytics read side of this context (ADR 0013): the analytics topic, its projector and the reports binary."
    },
    {
      "name": "consumed",
      "description": "Events produced by sibling contexts that this service consumes (ADR 0003)."
    }
  ],
  "channels": {
    "warehouse.exception-management.events": {
      "description": "This service's integration topic. Written by the outbox relay; key = case\nid (source type for the policy event); the only Kafka header on every\nmessage is the CloudEvents `content-type` (the relay sets no\n`traceparent`). Rows the relay can never encode are parked raw on\n`warehouse.exception-management.events.dlq`. Dispatch on the full\n`type`, ignore unknown types, dedupe on `id`.\n",
      "subscribe": {
        "operationId": "receiveExceptionEvents",
        "summary": "Receive ExceptionCase and ExceptionPolicy events.",
        "description": "Subscribe to the case lifecycle. Route on the full `type`\n(`com.warehouse.wes.exception-management.exceptioncase.<EventName>`).\n`ExceptionOpened` announces a case (with its frozen source payload);\n`ExceptionTriaged`, `ExceptionAssigned` and `ExceptionEscalated` are\noperator/sweeper facts; `ExceptionResolved` and\n`ExceptionAutoResolved` are terminal. `ExceptionPolicyDeclared` (key\nand subject = the source type) announces a policy version.\n",
        "tags": [
          {
            "name": "exceptioncase"
          }
        ],
        "message": {
          "oneOf": [
            {
              "x-no-consumer-reason": "case lifecycle fact; console and ops-agent read cases via REST; no event consumer in v1",
              "name": "ExceptionOpened",
              "title": "Exception opened",
              "summary": "A source fact created a case (first occurrence of the dedup key).",
              "description": "`type` = `com.warehouse.wes.exception-management.exceptioncase.ExceptionOpened`;\nsubject and key = the case id. `sla_due_at` is `opened_at` plus the\npolicy's `sla_minutes` for the source type. `source_payload` is the\nfrozen copy of the producer's `data` exactly as consumed: the event\nnever changes, and the case's copy never changes after open, except\nStagedHoldShortfall, whose open case records the latest shortfall's\npayload (ADR 0018; no event carries that refresh). `site_id` is null when the\nsource event carries no site. `actor` (optional, default `system`) is\nthe operator id when a person opened the case by hand (ADR 0017;\n`source_type` is then the manual type and `source_payload.manual` is\ntrue).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "exceptioncase"
                }
              ],
              "payload": {
                "allOf": [
                  {
                    "type": "object",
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
                        "format": "uuid",
                        "x-parser-schema-id": "<anonymous-schema-2>"
                      },
                      "source": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-3>"
                      },
                      "type": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-4>"
                      },
                      "subject": {
                        "type": "string",
                        "description": "The aggregate instance id (the case id for case events; the source type for the policy event).",
                        "x-parser-schema-id": "<anonymous-schema-5>"
                      },
                      "time": {
                        "type": "string",
                        "format": "date-time",
                        "x-parser-schema-id": "<anonymous-schema-6>"
                      },
                      "datacontenttype": {
                        "type": "string",
                        "const": "application/json",
                        "x-parser-schema-id": "<anonymous-schema-7>"
                      },
                      "dataschema": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-8>"
                      }
                    },
                    "x-parser-schema-id": "CloudEventEnvelope"
                  },
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "case_id",
                          "source_type",
                          "source_subject",
                          "site_id",
                          "severity",
                          "queue",
                          "opened_at",
                          "sla_due_at",
                          "source_event_id",
                          "source_payload"
                        ],
                        "properties": {
                          "case_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-11>"
                          },
                          "source_type": {
                            "type": "string",
                            "description": "The full CloudEvents type of the consumed source fact.",
                            "x-parser-schema-id": "<anonymous-schema-12>"
                          },
                          "source_subject": {
                            "type": "string",
                            "description": "The subject of the consumed source fact (its aggregate id).",
                            "x-parser-schema-id": "<anonymous-schema-13>"
                          },
                          "site_id": {
                            "type": "string",
                            "nullable": true,
                            "description": "The site carried by the source fact; null when it has none.",
                            "x-parser-schema-id": "<anonymous-schema-14>"
                          },
                          "severity": {
                            "type": "string",
                            "enum": [
                              "LOW",
                              "MEDIUM",
                              "HIGH",
                              "CRITICAL"
                            ],
                            "description": "The policy default at open.",
                            "x-parser-schema-id": "<anonymous-schema-15>"
                          },
                          "queue": {
                            "type": "string",
                            "description": "The problem-solve queue the policy routes the case to.",
                            "x-parser-schema-id": "<anonymous-schema-16>"
                          },
                          "opened_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-17>"
                          },
                          "sla_due_at": {
                            "type": "string",
                            "format": "date-time",
                            "description": "opened_at + the policy's sla_minutes.",
                            "x-parser-schema-id": "<anonymous-schema-18>"
                          },
                          "source_event_id": {
                            "type": "string",
                            "description": "The CloudEvents id of the source fact that opened the case.",
                            "x-parser-schema-id": "<anonymous-schema-19>"
                          },
                          "source_payload": {
                            "type": "object",
                            "description": "Frozen copy of the source fact's data; never changes after open. For a manual open (ADR 0017) it is `{manual: true, opened_by, note, details?}`.",
                            "x-parser-schema-id": "<anonymous-schema-20>"
                          },
                          "actor": {
                            "type": "string",
                            "default": "system",
                            "description": "Who opened the case: `system` for a consumed fact (the default when absent), the operator id for a manual open (POST /exceptions, ADR 0017). Additive and optional; the `source_type` of a manual case is the manual type.",
                            "x-parser-schema-id": "<anonymous-schema-21>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-10>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-9>"
                  }
                ],
                "x-parser-schema-id": "ExceptionOpenedEvent"
              },
              "examples": [
                {
                  "name": "opened",
                  "summary": "A TaskCPTMissed fact opened the case for task task-8a1f.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "3f2a9c1e-6b48-4d17-9a0f-8e5d2c7b4a11",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptioncase.ExceptionOpened",
                    "subject": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                    "time": "2026-10-21T09:00:05Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:events:ExceptionOpened:v1",
                    "data": {
                      "case_id": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                      "source_type": "com.warehouse.wes.fulfillment-execution.task.TaskCPTMissed",
                      "source_subject": "task-8a1f",
                      "site_id": null,
                      "severity": "HIGH",
                      "queue": "cps-front",
                      "opened_at": "2026-10-21T09:00:05Z",
                      "sla_due_at": "2026-10-21T09:30:05Z",
                      "source_event_id": "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
                      "source_payload": {
                        "task_id": "task-8a1f",
                        "order_ref": "wu-8a1f",
                        "task_type": "PICK",
                        "cpt": "2026-09-30T14:55:00Z"
                      },
                      "actor": "system"
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "case lifecycle fact; console and ops-agent read cases via REST; no event consumer in v1",
              "name": "ExceptionTriaged",
              "title": "Exception triaged",
              "summary": "Severity and queue were set (policy default or operator).",
              "description": "`type` = `com.warehouse.wes.exception-management.exceptioncase.ExceptionTriaged`;\nsubject and key = the case id. `actor` is the operator id or `system`.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "exceptioncase"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "case_id",
                          "severity",
                          "queue",
                          "actor",
                          "at"
                        ],
                        "properties": {
                          "case_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-24>"
                          },
                          "severity": {
                            "type": "string",
                            "enum": [
                              "LOW",
                              "MEDIUM",
                              "HIGH",
                              "CRITICAL"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-25>"
                          },
                          "queue": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-26>"
                          },
                          "actor": {
                            "type": "string",
                            "description": "The operator id or `system`.",
                            "x-parser-schema-id": "<anonymous-schema-27>"
                          },
                          "at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-28>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-23>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-22>"
                  }
                ],
                "x-parser-schema-id": "ExceptionTriagedEvent"
              },
              "examples": [
                {
                  "name": "triaged",
                  "summary": "An operator moved the case to the inbound queue at high severity.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "5c4b2d8f-1a39-4e60-8b2d-7f6e5a4b3c22",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptioncase.ExceptionTriaged",
                    "subject": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                    "time": "2026-10-21T09:05:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:events:ExceptionTriaged:v1",
                    "data": {
                      "case_id": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                      "severity": "CRITICAL",
                      "queue": "cps-inbound",
                      "actor": "op-jane",
                      "at": "2026-10-21T09:05:00Z"
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "case lifecycle fact; console and ops-agent read cases via REST; no event consumer in v1",
              "name": "ExceptionAssigned",
              "title": "Exception assigned",
              "summary": "An owner took the case.",
              "description": "`type` = `com.warehouse.wes.exception-management.exceptioncase.ExceptionAssigned`;\nsubject and key = the case id. `assignee` is the operator id now\nowning the case; `actor` is who performed the assignment.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "exceptioncase"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "case_id",
                          "assignee",
                          "actor",
                          "at"
                        ],
                        "properties": {
                          "case_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-31>"
                          },
                          "assignee": {
                            "type": "string",
                            "description": "The operator id now owning the case.",
                            "x-parser-schema-id": "<anonymous-schema-32>"
                          },
                          "actor": {
                            "type": "string",
                            "description": "The operator id or `system` that performed the assignment.",
                            "x-parser-schema-id": "<anonymous-schema-33>"
                          },
                          "at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-34>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-30>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-29>"
                  }
                ],
                "x-parser-schema-id": "ExceptionAssignedEvent"
              },
              "examples": [
                {
                  "name": "assigned",
                  "summary": "op-marc took the case.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7e8f9a0b-2c4d-4e5f-8a9b-0c1d2e3f4a33",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptioncase.ExceptionAssigned",
                    "subject": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                    "time": "2026-10-21T09:10:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:events:ExceptionAssigned:v1",
                    "data": {
                      "case_id": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                      "assignee": "op-marc",
                      "actor": "op-jane",
                      "at": "2026-10-21T09:10:00Z"
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "case lifecycle fact; console and ops-agent read cases via REST; no event consumer in v1",
              "name": "ExceptionEscalated",
              "title": "Exception escalated",
              "summary": "The SLA clock breached, or the source reported its anomaly overdue; the ESCALATED flag was set (work continues).",
              "description": "`type` = `com.warehouse.wes.exception-management.exceptioncase.ExceptionEscalated`;\nsubject and key = the case id. Raised at most once per case: by the\nbounded SLA sweeper when `now` passes `sla_due_at` while the case is\nnot resolved, or by an `AcknowledgementDeadlineAtRisk` with `phase:\nOVERDUE` (ADR 0019; then `sla_due_at` may still lie in the future).\nThe flag never blocks a transition and is not a state (ADR 0002).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "exceptioncase"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "case_id",
                          "sla_due_at",
                          "at"
                        ],
                        "properties": {
                          "case_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-37>"
                          },
                          "sla_due_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-38>"
                          },
                          "at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-39>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-36>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-35>"
                  }
                ],
                "x-parser-schema-id": "ExceptionEscalatedEvent"
              },
              "examples": [
                {
                  "name": "escalated",
                  "summary": "The case breached its 30-minute SLA.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c44",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptioncase.ExceptionEscalated",
                    "subject": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                    "time": "2026-10-21T09:30:06Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:events:ExceptionEscalated:v1",
                    "data": {
                      "case_id": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                      "sla_due_at": "2026-10-21T09:30:05Z",
                      "at": "2026-10-21T09:30:06Z"
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "case lifecycle fact; console and ops-agent read cases via REST; no event consumer in v1",
              "name": "ExceptionResolved",
              "title": "Exception resolved",
              "summary": "A resolution code and root cause were recorded; the case is terminal.",
              "description": "`type` = `com.warehouse.wes.exception-management.exceptioncase.ExceptionResolved`;\nsubject and key = the case id. `resolution_code` and `root_cause` are\nmandatory; `note` is a free-form nullable remark. `actor` is the\noperator id. After this the case accepts no command (409-class error).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "exceptioncase"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "case_id",
                          "resolution_code",
                          "root_cause",
                          "note",
                          "actor",
                          "at"
                        ],
                        "properties": {
                          "case_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-42>"
                          },
                          "resolution_code": {
                            "type": "string",
                            "description": "What was done about the case (a code",
                            "not prose).": null,
                            "x-parser-schema-id": "<anonymous-schema-43>"
                          },
                          "root_cause": {
                            "type": "string",
                            "description": "Why it happened (a code",
                            "not prose).": null,
                            "x-parser-schema-id": "<anonymous-schema-44>"
                          },
                          "note": {
                            "type": "string",
                            "nullable": true,
                            "description": "Free-form remark; null when none.",
                            "x-parser-schema-id": "<anonymous-schema-45>"
                          },
                          "actor": {
                            "type": "string",
                            "description": "The operator id that resolved the case.",
                            "x-parser-schema-id": "<anonymous-schema-46>"
                          },
                          "at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-47>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-41>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-40>"
                  }
                ],
                "x-parser-schema-id": "ExceptionResolvedEvent"
              },
              "examples": [
                {
                  "name": "resolved",
                  "summary": "The task was re-run and the promise restored.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "1f2e3d4c-5b6a-4789-9abc-def012345678",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptioncase.ExceptionResolved",
                    "subject": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                    "time": "2026-10-21T09:25:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:events:ExceptionResolved:v1",
                    "data": {
                      "case_id": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                      "resolution_code": "WORK_COMPLETED",
                      "root_cause": "OPERATOR_UNAVAILABLE",
                      "note": null,
                      "actor": "op-marc",
                      "at": "2026-10-21T09:25:00Z"
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "case lifecycle fact; console and ops-agent read cases via REST; no event consumer in v1",
              "name": "ExceptionAutoResolved",
              "title": "Exception auto-resolved",
              "summary": "A declarative policy rule closed the case on a correlated fact.",
              "description": "`type` = `com.warehouse.wes.exception-management.exceptioncase.ExceptionAutoResolved`;\nsubject and key = the case id. `rule_id` names the policy's\nauto-resolve rule that fired; it is derived, `<governed source\ntype>-><correlated type>`; `correlated_type` and\n`correlated_event_id` are the full CloudEvents type and id of the\ncorrelated fact that satisfied the rule (for example an\n`OrderRepromised` for the same work unit within the window).\n`note` (ADR 0012) is the closing fact's outcome when it carries one\n(a held-stock disposition or release); null when it does not.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "exceptioncase"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "case_id",
                          "rule_id",
                          "correlated_type",
                          "correlated_event_id",
                          "at"
                        ],
                        "properties": {
                          "case_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-50>"
                          },
                          "rule_id": {
                            "type": "string",
                            "description": "The policy's auto-resolve rule that fired.",
                            "x-parser-schema-id": "<anonymous-schema-51>"
                          },
                          "correlated_type": {
                            "type": "string",
                            "description": "The full CloudEvents type of the correlated fact.",
                            "x-parser-schema-id": "<anonymous-schema-52>"
                          },
                          "correlated_event_id": {
                            "type": "string",
                            "description": "The CloudEvents id of the correlated fact.",
                            "x-parser-schema-id": "<anonymous-schema-53>"
                          },
                          "note": {
                            "type": "string",
                            "nullable": true,
                            "description": "The closing fact's outcome when it carries one (ADR 0012); null when it does not.",
                            "x-parser-schema-id": "<anonymous-schema-54>"
                          },
                          "at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-55>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-49>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-48>"
                  }
                ],
                "x-parser-schema-id": "ExceptionAutoResolvedEvent"
              },
              "examples": [
                {
                  "name": "autoResolved",
                  "summary": "The repromised order closed the CPT-miss case.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "2e3f4a5b-6c7d-4899-a0bc-def012345678",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptioncase.ExceptionAutoResolved",
                    "subject": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                    "time": "2026-10-21T09:20:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:events:ExceptionAutoResolved:v1",
                    "data": {
                      "case_id": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                      "rule_id": "com.warehouse.wes.fulfillment-execution.task.TaskCPTMissed->com.warehouse.wes.order-management.order.OrderRepromised",
                      "correlated_type": "com.warehouse.wes.order-management.order.OrderRepromised",
                      "correlated_event_id": "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
                      "note": null,
                      "at": "2026-10-21T09:20:00Z"
                    }
                  }
                },
                {
                  "name": "heldStockDispositioned",
                  "summary": "ADR 0012 — a RETURN_TO_VENDOR disposition closed the held-stock case.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "5c4b3a29-1e2f-4a89-b7c6-d5e4f3a2b1c0",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptioncase.ExceptionAutoResolved",
                    "subject": "case-2e3f4a5b-6c7d-4899-a0bc-def012345679",
                    "time": "2026-11-12T10:30:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:events:ExceptionAutoResolved:v1",
                    "data": {
                      "case_id": "case-2e3f4a5b-6c7d-4899-a0bc-def012345679",
                      "rule_id": "com.warehouse.wms.inventory-storage.stock.StockHeld->com.warehouse.wms.inventory-storage.stock.StockDispositioned",
                      "correlated_type": "com.warehouse.wms.inventory-storage.stock.StockDispositioned",
                      "correlated_event_id": "0b3a8d96-4c79-4e5a-9f60-2e410a5c3d78",
                      "note": "disposition RETURN_TO_VENDOR",
                      "at": "2026-11-12T10:30:00Z"
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "policy declaration fact (append-only versions); no event consumer in v1",
              "name": "ExceptionPolicyDeclared",
              "title": "Exception policy declared",
              "summary": "A new version of the handling policy of a source type.",
              "description": "`type` = `com.warehouse.wes.exception-management.exceptionpolicy.ExceptionPolicyDeclared`;\nsubject and key = the source type (the full CloudEvents type string of\nthe consumed source event the policy governs). Policies are\nappend-only versions; the new version governs cases opened afterwards.\n`auto_resolve` is null when the source type has no auto-resolve rule.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "exceptionpolicy"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "source_type",
                          "version",
                          "severity",
                          "queue",
                          "sla_minutes",
                          "auto_resolve"
                        ],
                        "properties": {
                          "source_type": {
                            "type": "string",
                            "description": "The full CloudEvents type of the governed source fact.",
                            "x-parser-schema-id": "<anonymous-schema-58>"
                          },
                          "version": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "Append-only: 1 for the first declaration, +1 per accepted change.",
                            "x-parser-schema-id": "<anonymous-schema-59>"
                          },
                          "severity": {
                            "type": "string",
                            "enum": [
                              "LOW",
                              "MEDIUM",
                              "HIGH",
                              "CRITICAL"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-60>"
                          },
                          "queue": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-61>"
                          },
                          "sla_minutes": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "The SLA budget of cases opened under this policy.",
                            "x-parser-schema-id": "<anonymous-schema-62>"
                          },
                          "auto_resolve": {
                            "type": "object",
                            "nullable": true,
                            "allOf": [
                              {
                                "type": "object",
                                "required": [
                                  "on_type",
                                  "within_minutes"
                                ],
                                "properties": {
                                  "on_type": {
                                    "type": "string",
                                    "description": "The full CloudEvents type of the correlated fact that closes the case (e.g. OrderRepromised).",
                                    "x-parser-schema-id": "<anonymous-schema-64>"
                                  },
                                  "within_minutes": {
                                    "type": "integer",
                                    "minimum": 1,
                                    "description": "The correlated fact counts only within this many minutes of the case's last occurrence.",
                                    "x-parser-schema-id": "<anonymous-schema-65>"
                                  }
                                },
                                "x-parser-schema-id": "AutoResolveRule"
                              }
                            ],
                            "x-parser-schema-id": "<anonymous-schema-63>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-57>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-56>"
                  }
                ],
                "x-parser-schema-id": "ExceptionPolicyDeclaredEvent"
              },
              "examples": [
                {
                  "name": "declared",
                  "summary": "TaskCPTMissed defaults to HIGH, cps-front, 30-minute SLA, repromise auto-resolve.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "4a5b6c7d-8e9f-4a0b-8c1d-2e3f4a5b6c55",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptionpolicy.ExceptionPolicyDeclared",
                    "subject": "com.warehouse.wes.fulfillment-execution.task.TaskCPTMissed",
                    "time": "2026-10-21T08:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:events:ExceptionPolicyDeclared:v1",
                    "data": {
                      "source_type": "com.warehouse.wes.fulfillment-execution.task.TaskCPTMissed",
                      "version": 1,
                      "severity": "HIGH",
                      "queue": "cps-front",
                      "sla_minutes": 30,
                      "auto_resolve": {
                        "on_type": "com.warehouse.wes.order-management.order.OrderRepromised",
                        "within_minutes": 60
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
    "warehouse.exception-management.analytics": {
      "description": "This service's own analytics stream (ADR 0013), written by the SAME\ntransactional outbox relay as the integration topic: every published\nfact appears here too, under the SAME CloudEvents id and `type`, with\nonly the `dataschema` stream segment different\n(urn:warehouse:exception-management:analytics:<EventName>:v1). It is NOT\nan integration contract: the only consumer is this service's\ncmd/exceptions-projector (fixed group from `ANALYTICS_CONSUMER_GROUP`,\nstarting at the earliest retained offset), which folds the events into\nthe analytical database; its deterministic poison goes to\nwarehouse.exception-management.analytics.dlq. Other contexts keep\nreading warehouse.exception-management.events.\n",
      "subscribe": {
        "operationId": "receiveExceptionAnalytics",
        "summary": "Receive the analytics twin of every published fact.",
        "description": "Payloads are byte-for-byte the integration payloads (ADR 0013); only\nthe dataschema names the analytics stream. The projector answers the\nroot-cause-frequency, mean-time-to-resolve, sla-breach-rate and\nfreshness reports from the folded facts.\n",
        "tags": [
          {
            "name": "analytics"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "ExceptionOpened",
              "title": "Exception opened (analytics twin)",
              "summary": "The analytics-stream twin of ExceptionOpened (ADR 0013).",
              "description": "Same `type`, `id`, `subject`, key and payload as the integration message; `dataschema` = `urn:warehouse:exception-management:analytics:ExceptionOpened:v1`. Consumed only by cmd/exceptions-projector.",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload",
              "examples": [
                {
                  "name": "opened",
                  "summary": "A TaskCPTMissed fact opened the case for task task-8a1f.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "3f2a9c1e-6b48-4d17-9a0f-8e5d2c7b4a11",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptioncase.ExceptionOpened",
                    "subject": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                    "time": "2026-10-21T09:00:05Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:analytics:ExceptionOpened:v1",
                    "data": {
                      "case_id": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                      "source_type": "com.warehouse.wes.fulfillment-execution.task.TaskCPTMissed",
                      "source_subject": "task-8a1f",
                      "site_id": null,
                      "severity": "HIGH",
                      "queue": "cps-front",
                      "opened_at": "2026-10-21T09:00:05Z",
                      "sla_due_at": "2026-10-21T09:30:05Z",
                      "source_event_id": "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
                      "source_payload": {
                        "task_id": "task-8a1f",
                        "order_ref": "wu-8a1f",
                        "task_type": "PICK",
                        "cpt": "2026-09-30T14:55:00Z"
                      },
                      "actor": "system"
                    }
                  }
                }
              ]
            },
            {
              "name": "ExceptionTriaged",
              "title": "Exception triaged (analytics twin)",
              "summary": "The analytics-stream twin of ExceptionTriaged (ADR 0013).",
              "description": "Same `type`, `id`, `subject`, key and payload as the integration message; `dataschema` = `urn:warehouse:exception-management:analytics:ExceptionTriaged:v1`. Consumed only by cmd/exceptions-projector.",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[1].payload",
              "examples": [
                {
                  "name": "triaged",
                  "summary": "An operator moved the case to the inbound queue at high severity.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "5c4b2d8f-1a39-4e60-8b2d-7f6e5a4b3c22",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptioncase.ExceptionTriaged",
                    "subject": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                    "time": "2026-10-21T09:05:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:analytics:ExceptionTriaged:v1",
                    "data": {
                      "case_id": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                      "severity": "CRITICAL",
                      "queue": "cps-inbound",
                      "actor": "op-jane",
                      "at": "2026-10-21T09:05:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "ExceptionAssigned",
              "title": "Exception assigned (analytics twin)",
              "summary": "The analytics-stream twin of ExceptionAssigned (ADR 0013).",
              "description": "Same `type`, `id`, `subject`, key and payload as the integration message; `dataschema` = `urn:warehouse:exception-management:analytics:ExceptionAssigned:v1`. Consumed only by cmd/exceptions-projector.",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[2].payload",
              "examples": [
                {
                  "name": "assigned",
                  "summary": "op-marc took the case.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7e8f9a0b-2c4d-4e5f-8a9b-0c1d2e3f4a33",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptioncase.ExceptionAssigned",
                    "subject": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                    "time": "2026-10-21T09:10:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:analytics:ExceptionAssigned:v1",
                    "data": {
                      "case_id": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                      "assignee": "op-marc",
                      "actor": "op-jane",
                      "at": "2026-10-21T09:10:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "ExceptionEscalated",
              "title": "Exception escalated (analytics twin)",
              "summary": "The analytics-stream twin of ExceptionEscalated (ADR 0013).",
              "description": "Same `type`, `id`, `subject`, key and payload as the integration message; `dataschema` = `urn:warehouse:exception-management:analytics:ExceptionEscalated:v1`. Consumed only by cmd/exceptions-projector.",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[3].payload",
              "examples": [
                {
                  "name": "escalated",
                  "summary": "The case breached its 30-minute SLA.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c44",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptioncase.ExceptionEscalated",
                    "subject": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                    "time": "2026-10-21T09:30:06Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:analytics:ExceptionEscalated:v1",
                    "data": {
                      "case_id": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                      "sla_due_at": "2026-10-21T09:30:05Z",
                      "at": "2026-10-21T09:30:06Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "ExceptionResolved",
              "title": "Exception resolved (analytics twin)",
              "summary": "The analytics-stream twin of ExceptionResolved (ADR 0013).",
              "description": "Same `type`, `id`, `subject`, key and payload as the integration message; `dataschema` = `urn:warehouse:exception-management:analytics:ExceptionResolved:v1`. Consumed only by cmd/exceptions-projector.",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[4].payload",
              "examples": [
                {
                  "name": "resolved",
                  "summary": "The task was re-run and the promise restored.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "1f2e3d4c-5b6a-4789-9abc-def012345678",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptioncase.ExceptionResolved",
                    "subject": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                    "time": "2026-10-21T09:25:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:analytics:ExceptionResolved:v1",
                    "data": {
                      "case_id": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                      "resolution_code": "WORK_COMPLETED",
                      "root_cause": "OPERATOR_UNAVAILABLE",
                      "note": null,
                      "actor": "op-marc",
                      "at": "2026-10-21T09:25:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "ExceptionAutoResolved",
              "title": "Exception auto-resolved (analytics twin)",
              "summary": "The analytics-stream twin of ExceptionAutoResolved (ADR 0013).",
              "description": "Same `type`, `id`, `subject`, key and payload as the integration message; `dataschema` = `urn:warehouse:exception-management:analytics:ExceptionAutoResolved:v1`. Consumed only by cmd/exceptions-projector.",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[5].payload",
              "examples": [
                {
                  "name": "autoResolved",
                  "summary": "The repromised order closed the CPT-miss case.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "2e3f4a5b-6c7d-4899-a0bc-def012345678",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptioncase.ExceptionAutoResolved",
                    "subject": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                    "time": "2026-10-21T09:20:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:analytics:ExceptionAutoResolved:v1",
                    "data": {
                      "case_id": "case-1d2e3f4a-5b6c-4789-9abc-def012345678",
                      "rule_id": "com.warehouse.wes.fulfillment-execution.task.TaskCPTMissed->com.warehouse.wes.order-management.order.OrderRepromised",
                      "correlated_type": "com.warehouse.wes.order-management.order.OrderRepromised",
                      "correlated_event_id": "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
                      "at": "2026-10-21T09:20:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "ExceptionPolicyDeclared",
              "title": "Exception policy declared (analytics twin)",
              "summary": "The analytics-stream twin of ExceptionPolicyDeclared (ADR 0013).",
              "description": "Same `type`, `id`, `subject`, key and payload as the integration message; `dataschema` = `urn:warehouse:exception-management:analytics:ExceptionPolicyDeclared:v1`. Consumed only by cmd/exceptions-projector.",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[6].payload",
              "examples": [
                {
                  "name": "declared",
                  "summary": "TaskCPTMissed defaults to HIGH, cps-front, 30-minute SLA, repromise auto-resolve.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "4a5b6c7d-8e9f-4a0b-8c1d-2e3f4a5b6c55",
                    "source": "/warehouse/exception-management",
                    "type": "com.warehouse.wes.exception-management.exceptionpolicy.ExceptionPolicyDeclared",
                    "subject": "com.warehouse.wes.fulfillment-execution.task.TaskCPTMissed",
                    "time": "2026-10-21T08:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:exception-management:analytics:ExceptionPolicyDeclared:v1",
                    "data": {
                      "source_type": "com.warehouse.wes.fulfillment-execution.task.TaskCPTMissed",
                      "version": 1,
                      "severity": "HIGH",
                      "queue": "cps-front",
                      "sla_minutes": 30,
                      "auto_resolve": {
                        "on_type": "com.warehouse.wes.order-management.order.OrderRepromised",
                        "within_minutes": 60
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
    "warehouse.fulfillment.events": {
      "description": "fulfillment-execution's integration topic. This service consumes\n`TaskCPTMissed`, `PackageDiverted` and `WeightDiscrepancyDetected` under\na stable consumer group read from env `FULFILLMENT_EXCEPTIONS_CONSUMER_GROUP`.\nEvery other type on the topic is ignored. `PackageDiverted` and\n`WeightDiscrepancyDetected` arrive here only after the producer's\npromotion PR (they are analytics-only today); the contract below is\npinned consumer-first.\n",
      "publish": {
        "operationId": "consumeFulfillmentEvents",
        "summary": "Consume fulfillment-execution exception facts.",
        "description": "`TaskCPTMissed` is re-fired on every sweep tick by design: a repeat\ndoes not open a second case, it touches the open one (occurrence + 1,\n`lastSeenAt`). `order_ref` is WES's per-line work unit id\n`{order_id}-line-{line_no}` (order-management ADR 0018); an\n`OrderRepromised` for that order line closes the case through the\npolicy's auto-resolve rule. The CloudEvents `id` claim and the effect\ncommit in one transaction; the offset is committed afterwards (ADR 0003).\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "TaskCPTMissed",
              "title": "TaskCPTMissed (consumed, fulfillment-execution)",
              "summary": "A task is still open past its CPT deadline.",
              "description": "`type` = `com.warehouse.wes.fulfillment-execution.task.TaskCPTMissed`,\nsource `/warehouse/fulfillment-execution`, dataschema\n`urn:warehouse:fulfillment-execution:events:TaskCPTMissed:v1`. Subject\nand Kafka key = the task id. Re-fired on every sweep pass while the\ntask stays open: every repeat after the first touches the open case\n(occurrence + 1, `lastSeenAt`), never opens a second one.\n`order_ref` is WES's work unit id `{order_id}-line-{line_no}`;\n`task_type` is omitted when unknown.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "task_id",
                          "order_ref",
                          "cpt"
                        ],
                        "properties": {
                          "task_id": {
                            "type": "string",
                            "description": "The task still open past its CPT.",
                            "x-parser-schema-id": "<anonymous-schema-68>"
                          },
                          "order_ref": {
                            "type": "string",
                            "description": "The work unit id `{order_id}-line-{line_no}`.",
                            "x-parser-schema-id": "<anonymous-schema-69>"
                          },
                          "task_type": {
                            "type": "string",
                            "enum": [
                              "PICK",
                              "PACK",
                              "SLAM",
                              "REBIN",
                              "DISPATCH",
                              "ARRIVAL"
                            ],
                            "description": "Omitted when unknown.",
                            "x-parser-schema-id": "<anonymous-schema-70>"
                          },
                          "cpt": {
                            "type": "string",
                            "format": "date-time",
                            "description": "The missed CPT deadline.",
                            "x-parser-schema-id": "<anonymous-schema-71>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-67>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-66>"
                  }
                ],
                "x-parser-schema-id": "TaskCPTMissedEvent"
              },
              "examples": [
                {
                  "name": "taskCPTMissed",
                  "summary": "A PICK task is past its 14:55 CPT.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
                    "source": "/warehouse/fulfillment-execution",
                    "type": "com.warehouse.wes.fulfillment-execution.task.TaskCPTMissed",
                    "subject": "task-8a1f",
                    "time": "2026-09-30T15:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:fulfillment-execution:events:TaskCPTMissed:v1",
                    "data": {
                      "task_id": "task-8a1f",
                      "order_ref": "wu-8a1f",
                      "task_type": "PICK",
                      "cpt": "2026-09-30T14:55:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "PackageDiverted",
              "title": "PackageDiverted (consumed, fulfillment-execution)",
              "summary": "A package was diverted off the standard path.",
              "description": "PENDING PRODUCER PROMOTION P1: fulfillment-execution publishes this\ntype on its analytics topic only today; it arrives on\n`warehouse.fulfillment.events` (dataschema\n`urn:warehouse:fulfillment-execution:events:PackageDiverted:v1`) once\nthe producer's promotion PR merges. `type` =\n`com.warehouse.wes.fulfillment-execution.package.PackageDiverted`,\nsource `/warehouse/fulfillment-execution`. Subject and Kafka key = the\npackage id.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "package_id"
                        ],
                        "properties": {
                          "package_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-74>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-73>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-72>"
                  }
                ],
                "x-parser-schema-id": "PackageDivertedEvent"
              },
              "examples": [
                {
                  "name": "packageDiverted",
                  "summary": "Package p1 left the standard path.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4c",
                    "source": "/warehouse/fulfillment-execution",
                    "type": "com.warehouse.wes.fulfillment-execution.package.PackageDiverted",
                    "subject": "p1",
                    "time": "2026-09-30T15:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:fulfillment-execution:events:PackageDiverted:v1",
                    "data": {
                      "package_id": "p1"
                    }
                  }
                }
              ]
            },
            {
              "name": "WeightDiscrepancyDetected",
              "title": "WeightDiscrepancyDetected (consumed, fulfillment-execution)",
              "summary": "SLAM found the package weight out of tolerance.",
              "description": "PENDING PRODUCER PROMOTION P1: analytics-only today; arrives on\n`warehouse.fulfillment.events` (dataschema\n`urn:warehouse:fulfillment-execution:events:WeightDiscrepancyDetected:v1`)\nonce the producer's promotion PR merges. `type` =\n`com.warehouse.wes.fulfillment-execution.package.WeightDiscrepancyDetected`,\nsource `/warehouse/fulfillment-execution`. Subject and Kafka key = the\npackage id.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "package_id",
                          "expected_g",
                          "actual_g"
                        ],
                        "properties": {
                          "package_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-77>"
                          },
                          "expected_g": {
                            "type": "integer",
                            "format": "int64",
                            "x-parser-schema-id": "<anonymous-schema-78>"
                          },
                          "actual_g": {
                            "type": "integer",
                            "format": "int64",
                            "x-parser-schema-id": "<anonymous-schema-79>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-76>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-75>"
                  }
                ],
                "x-parser-schema-id": "WeightDiscrepancyDetectedEvent"
              },
              "examples": [
                {
                  "name": "weightDiscrepancy",
                  "summary": "The package weighed 1200 g against an expected 1000 g.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4d",
                    "source": "/warehouse/fulfillment-execution",
                    "type": "com.warehouse.wes.fulfillment-execution.package.WeightDiscrepancyDetected",
                    "subject": "p1",
                    "time": "2026-09-30T15:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:fulfillment-execution:events:WeightDiscrepancyDetected:v1",
                    "data": {
                      "package_id": "p1",
                      "expected_g": 1000,
                      "actual_g": 1200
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
      "description": "wes-work-planning's integration topic. This service consumes ONLY\n`BacklogThresholdBreached` under a stable consumer group read from env\n`WORK_PLANNING_EXCEPTIONS_CONSUMER_GROUP`. Every other type is ignored.\n",
      "publish": {
        "operationId": "consumeWorkPlanningEvents",
        "summary": "Consume the backlog alarm of a process path.",
        "description": "The published `data` carries only `path_id` (the producer's contract);\nthe case is one per path while the alarm keeps re-firing on every\nobservation sweep. Repeats touch the open case, they never open a\nsecond one. The CloudEvents `id` claim and the effect commit in one\ntransaction.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "name": "BacklogThresholdBreached",
          "title": "BacklogThresholdBreached (consumed, wes-work-planning)",
          "summary": "A path's backlog depth crossed its alarm threshold.",
          "description": "`type` = `com.warehouse.wes.work-planning.workpool.BacklogThresholdBreached`,\nsource `/warehouse/wes-work-planning`, dataschema\n`urn:warehouse:wes-work-planning:events:BacklogThresholdBreached:v1`.\nSubject and Kafka key = the path id. The published `data` carries ONLY\n`path_id` (the producer's contract); consumers wanting the depth and\nrate numbers read the producer's telemetry projection instead. The\nsignal re-fires on every observation sweep: repeats touch the open\ncase, never open a second one.\n",
          "contentType": "application/cloudevents+json",
          "tags": [
            {
              "name": "consumed"
            }
          ],
          "payload": {
            "allOf": [
              "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
              {
                "type": "object",
                "properties": {
                  "data": {
                    "type": "object",
                    "required": [
                      "path_id"
                    ],
                    "properties": {
                      "path_id": {
                        "type": "string",
                        "description": "The process path whose backlog crossed its alarm threshold.",
                        "x-parser-schema-id": "<anonymous-schema-82>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-81>"
                  }
                },
                "x-parser-schema-id": "<anonymous-schema-80>"
              }
            ],
            "x-parser-schema-id": "BacklogThresholdBreachedEvent"
          },
          "examples": [
            {
              "name": "backlogThresholdBreached",
              "summary": "The pack-singles buffer went over its alarm threshold.",
              "payload": {
                "specversion": "1.0",
                "id": "9c4a1e60-8b72-4d31-a5f9-7e2c3b0d6f18",
                "source": "/warehouse/wes-work-planning",
                "type": "com.warehouse.wes.work-planning.workpool.BacklogThresholdBreached",
                "subject": "pack-singles",
                "time": "2026-08-21T22:25:00Z",
                "datacontenttype": "application/json",
                "dataschema": "urn:warehouse:wes-work-planning:events:BacklogThresholdBreached:v1",
                "data": {
                  "path_id": "pack-singles"
                }
              }
            }
          ]
        }
      }
    },
    "warehouse.network-fulfillment.events": {
      "description": "network-fulfillment's integration topic. This service consumes\n`AcknowledgementDeadlineAtRisk` and `OrphanedHoldCancelled` under a\nstable consumer group read from env `NETWORK_FULFILLMENT_EXCEPTIONS_CONSUMER_GROUP`.\nEvery other type is ignored.\n",
      "publish": {
        "operationId": "consumeNetworkFulfillmentEvents",
        "summary": "Consume network-order acknowledgement risk and orphaned holds.",
        "description": "Both events re-fire on every sweep pass for as long as the condition\nholds: a repeat touches the open case (occurrence + 1, `lastSeenAt`),\nnever opens a second one. An `AcknowledgementDeadlineAtRisk` with\n`phase: OVERDUE` also escalates the case at once (ADR 0019); when the\nlatest case was resolved before `acknowledgeBy`, it opens a new,\nescalated case instead. The CloudEvents `id` claim and the effect\ncommit in one transaction.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "AcknowledgementDeadlineAtRisk",
              "title": "AcknowledgementDeadlineAtRisk (consumed, network-fulfillment)",
              "summary": "A network order's acknowledgement window closed with no answer.",
              "description": "`type` = `com.warehouse.wes.network-fulfillment.networkorder.AcknowledgementDeadlineAtRisk`,\nsource `/warehouse/network-fulfillment`, dataschema\n`urn:warehouse:network-fulfillment:events:AcknowledgementDeadlineAtRisk:v1`.\nSubject and Kafka key = the network order reference (`networkRef`). A\nreported fact that re-fires on every sweep pass while the order is\nstill NEW near or past `acknowledgeBy`: repeats touch the open case,\nnever open a second one. `phase` (ADR 0019): `APPROACHING`, an absent\nphase and any unknown value only open or touch. `OVERDUE` also sets\nthe ESCALATED flag (one `ExceptionEscalated` per case, before the SLA\nbreach if need be); the flag is never cleared, so a later\n`APPROACHING` does not de-escalate. An `OVERDUE` fact for a key whose\nlatest case was RESOLVED strictly before `acknowledgeBy` opens a new,\nescalated case (a resolved case never reopens); resolved at or after\n`acknowledgeBy`, the case is only touched. An `OVERDUE` fact whose\n`acknowledgeBy` is not an RFC 3339 instant is dead-lettered.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "networkRef",
                          "siteId",
                          "acknowledgeBy",
                          "at"
                        ],
                        "properties": {
                          "networkRef": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-85>"
                          },
                          "siteId": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-86>"
                          },
                          "acknowledgeBy": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-87>"
                          },
                          "phase": {
                            "type": "string",
                            "description": "APPROACHING or OVERDUE (ADR 0019). Absent on events published before the producer added it; absent or unknown = touch only.",
                            "x-parser-schema-id": "<anonymous-schema-88>"
                          },
                          "at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-89>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-84>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-83>"
                  }
                ],
                "x-parser-schema-id": "AcknowledgementDeadlineAtRiskEvent"
              },
              "examples": [
                {
                  "name": "acknowledgementDeadlineAtRisk",
                  "summary": "Network order po-1's acknowledgement window closed unanswered.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "1a2b3c4d-5e6f-4788-9900-aabbccddeeff",
                    "source": "/warehouse/network-fulfillment",
                    "type": "com.warehouse.wes.network-fulfillment.networkorder.AcknowledgementDeadlineAtRisk",
                    "subject": "po-1",
                    "time": "2026-09-24T08:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:network-fulfillment:events:AcknowledgementDeadlineAtRisk:v1",
                    "data": {
                      "networkRef": "po-1",
                      "siteId": "site-1",
                      "acknowledgeBy": "2026-09-24T08:00:00Z",
                      "at": "2026-09-24T08:00:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "OrphanedHoldCancelled",
              "title": "OrphanedHoldCancelled (consumed, network-fulfillment)",
              "summary": "A hold order-management made for demand nobody decided was cancelled.",
              "description": "`type` = `com.warehouse.wes.network-fulfillment.networkorder.OrphanedHoldCancelled`,\nsource `/warehouse/network-fulfillment`, dataschema\n`urn:warehouse:network-fulfillment:events:OrphanedHoldCancelled:v1`.\nSubject and Kafka key = the network order reference (`networkRef`).\n`answer` is what order-management said to the cancel (`CANCELLED` or\n`NOT_FOUND`); `localOrderId` is the held order-management order.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "networkRef",
                          "siteId",
                          "localOrderId",
                          "acknowledgeBy",
                          "answer",
                          "at"
                        ],
                        "properties": {
                          "networkRef": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-92>"
                          },
                          "siteId": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-93>"
                          },
                          "localOrderId": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-94>"
                          },
                          "acknowledgeBy": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-95>"
                          },
                          "answer": {
                            "type": "string",
                            "enum": [
                              "CANCELLED",
                              "NOT_FOUND"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-96>"
                          },
                          "at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-97>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-91>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-90>"
                  }
                ],
                "x-parser-schema-id": "OrphanedHoldCancelledEvent"
              },
              "examples": [
                {
                  "name": "orphanedHoldCancelled",
                  "summary": "The hold behind network order po-1 was cancelled after its window closed.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "2b3c4d5e-6f70-4899-8011-bbccddeeff00",
                    "source": "/warehouse/network-fulfillment",
                    "type": "com.warehouse.wes.network-fulfillment.networkorder.OrphanedHoldCancelled",
                    "subject": "po-1",
                    "time": "2026-09-23T08:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:network-fulfillment:events:OrphanedHoldCancelled:v1",
                    "data": {
                      "networkRef": "po-1",
                      "siteId": "site-1",
                      "localOrderId": "ord-1",
                      "acknowledgeBy": "2026-09-23T06:00:00Z",
                      "answer": "CANCELLED",
                      "at": "2026-09-23T08:00:00Z"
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
      "description": "order-management's integration topic. This service consumes ONLY\n`OrderRepromised` under a stable consumer group read from env\n`ORDER_CORRELATION_CONSUMER_GROUP`, and never as a case source: it is\nthe correlated fact that auto-resolves an open `TaskCPTMissed` case for\nthe same work unit (ADR 0002 auto-resolve rule). Every other type is\nignored.\n",
      "publish": {
        "operationId": "consumeOrderCorrelationEvents",
        "summary": "Consume re-promises as the correlated fact of the auto-resolve rule.",
        "description": "`OrderRepromised` opens no case. The rule reverses the work-unit\nformula (`{order_id}-line-{line_no}`) of the open case's source\n`order_ref` and compares it with the repromised `order_id`; a match\nwithin the rule's window auto-resolves the case, a mismatch is a\nno-op (the case stays open — fails soft). The CloudEvents `id` claim\nand the effect commit in one transaction.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "name": "OrderRepromised",
          "title": "OrderRepromised (consumed, order-management)",
          "summary": "A missed CPT pushed the order's promise to a later cutoff.",
          "description": "`type` = `com.warehouse.wes.order-management.order.OrderRepromised`,\nsource `/warehouse/order-management`, dataschema\n`urn:warehouse:order-management:events:OrderRepromised:v1`. Subject and\nKafka key = the order id. Never a case source: it is the correlated\nfact of the auto-resolve rule. The rule reverses the work-unit formula\nof the open case's source `order_ref` and compares it with\n`order_id`; no match is a no-op (the case stays open).\n",
          "contentType": "application/cloudevents+json",
          "tags": [
            {
              "name": "consumed"
            }
          ],
          "payload": {
            "allOf": [
              "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
              {
                "type": "object",
                "properties": {
                  "data": {
                    "type": "object",
                    "required": [
                      "order_id",
                      "cpt_id_old",
                      "cpt_id_new",
                      "reason"
                    ],
                    "properties": {
                      "order_id": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-100>"
                      },
                      "cpt_id_old": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-101>"
                      },
                      "cpt_id_new": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-102>"
                      },
                      "reason": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-103>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-99>"
                  }
                },
                "x-parser-schema-id": "<anonymous-schema-98>"
              }
            ],
            "x-parser-schema-id": "OrderRepromisedEvent"
          },
          "examples": [
            {
              "name": "orderRepromised",
              "summary": "The promise moved from the 12:00 to the 18:00 cutoff.",
              "payload": {
                "specversion": "1.0",
                "id": "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
                "source": "/warehouse/order-management",
                "type": "com.warehouse.wes.order-management.order.OrderRepromised",
                "subject": "ord-7c9e6679-7d5a-4b37-b2f1-93b0c4a1d8f2",
                "time": "2026-09-14T12:00:00Z",
                "datacontenttype": "application/json",
                "dataschema": "urn:warehouse:order-management:events:OrderRepromised:v1",
                "data": {
                  "order_id": "ord-7c9e6679-7d5a-4b37-b2f1-93b0c4a1d8f2",
                  "cpt_id_old": "sp1-1200",
                  "cpt_id_new": "sp1-1800",
                  "reason": "TaskCPTMissed"
                }
              }
            }
          ]
        }
      }
    },
    "warehouse.returns-processing.events": {
      "description": "returns-processing's integration topic. This service consumes ONLY\n`UnexpectedReturnReceived` under a stable consumer group read from env\n`RETURNS_EXCEPTIONS_CONSUMER_GROUP` (the producer ships in wave 3; the\ncontract below is pinned consumer-first). Every other type is ignored.\n",
      "publish": {
        "operationId": "consumeReturnsEvents",
        "summary": "Consume unexpected returns as problem-solve facts.",
        "description": "A return that arrived with no authorization opens one case per\n(receipt id, site): the dedup subject is `receipt_id` alone, so\nfurther lines of the same receipt touch the open case (`line_no`\nstays in the frozen payload only). The CloudEvents `id` claim and the effect commit in one\ntransaction.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "name": "UnexpectedReturnReceived",
          "title": "UnexpectedReturnReceived (consumed, returns-processing)",
          "summary": "A return line arrived with no authorization.",
          "description": "PENDING PRODUCER (wave 3): returns-processing ships this type on\n`warehouse.returns-processing.events`; the contract is pinned here\nconsumer-first from the fleet plan. `type` =\n`com.warehouse.wms.returns-processing.returnreceipt.UnexpectedReturnReceived`,\nsource `/warehouse/returns-processing`, dataschema\n`urn:warehouse:returns-processing:events:UnexpectedReturnReceived:v1`.\nSubject and Kafka key = the receipt id. One case per receipt line;\nrepeats touch the open case.\n",
          "contentType": "application/cloudevents+json",
          "tags": [
            {
              "name": "consumed"
            }
          ],
          "payload": {
            "allOf": [
              "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
              {
                "type": "object",
                "properties": {
                  "data": {
                    "type": "object",
                    "required": [
                      "receipt_id",
                      "line_no",
                      "sku",
                      "quantity",
                      "site_id",
                      "received_at"
                    ],
                    "properties": {
                      "receipt_id": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-106>"
                      },
                      "line_no": {
                        "type": "integer",
                        "minimum": 1,
                        "x-parser-schema-id": "<anonymous-schema-107>"
                      },
                      "sku": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-108>"
                      },
                      "quantity": {
                        "type": "integer",
                        "minimum": 1,
                        "x-parser-schema-id": "<anonymous-schema-109>"
                      },
                      "site_id": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-110>"
                      },
                      "received_at": {
                        "type": "string",
                        "format": "date-time",
                        "x-parser-schema-id": "<anonymous-schema-111>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-105>"
                  }
                },
                "x-parser-schema-id": "<anonymous-schema-104>"
              }
            ],
            "x-parser-schema-id": "UnexpectedReturnReceivedEvent"
          },
          "examples": [
            {
              "name": "unexpectedReturn",
              "summary": "Two units of SKU-9 arrived at site-1 with no RMA.",
              "payload": {
                "specversion": "1.0",
                "id": "8d7c6b5a-4f3e-4d2c-9b1a-0f9e8d7c6b5e",
                "source": "/warehouse/returns-processing",
                "type": "com.warehouse.wms.returns-processing.returnreceipt.UnexpectedReturnReceived",
                "subject": "rcpt-31c7",
                "time": "2026-10-21T10:12:00Z",
                "datacontenttype": "application/json",
                "dataschema": "urn:warehouse:returns-processing:events:UnexpectedReturnReceived:v1",
                "data": {
                  "receipt_id": "rcpt-31c7",
                  "line_no": 1,
                  "sku": "SKU-9",
                  "quantity": 2,
                  "site_id": "site-1",
                  "received_at": "2026-10-21T10:12:00Z"
                }
              }
            }
          ]
        }
      }
    },
    "warehouse.inbound-receiving.events": {
      "description": "inbound-receiving's integration topic. This service consumes ONLY\n`CartonDiscrepancyRaised` under a stable consumer group read from env\n`CARTON_DISCREPANCY_CONSUMER_GROUP` (ADR 0006). Every other type is\nignored.\n",
      "publish": {
        "operationId": "consumeInboundReceivingEvents",
        "summary": "Consume carton discrepancies as routed cases.",
        "description": "One case per (receipt_id, sscc or \"-\", kind); the dedup subject is\n`<receipt_id>/<sscc or ->/<kind>`. The kinds MissingCarton,\nDuplicateSscc, UnexpectedCarton, CaseQtyMismatch, MixedCaseDeclaredAsCasePack,\nMixedCartonContentMismatch, UnknownGtin and any unknown kind route to\nthe problem-solve policy; UnlabelledCarton and CartonOverLimit to the\nreceiving-lead policy (informational). The CloudEvents `id` claim and\nthe effect commit in one transaction.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "name": "CartonDiscrepancyRaised",
          "title": "CartonDiscrepancyRaised (consumed, inbound-receiving)",
          "summary": "A carton did not match its ASN or failed a receiving check.",
          "description": "`type` =\n`com.warehouse.wms.inbound-receiving.receipt.CartonDiscrepancyRaised`,\nsource `/warehouse/inbound-receiving`, subject and Kafka key = the\nreceipt id. `kind` is an open string (UnexpectedCarton, MissingCarton,\nDuplicateSscc, UnknownGtin, CaseQtyMismatch, MixedCaseDeclaredAsCasePack,\nUnlabelledCarton, CartonOverLimit, MixedCartonContentMismatch, ...).\n",
          "contentType": "application/cloudevents+json",
          "tags": [
            {
              "name": "consumed"
            }
          ],
          "payload": {
            "allOf": [
              "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
              {
                "type": "object",
                "properties": {
                  "data": {
                    "type": "object",
                    "required": [
                      "receipt_id",
                      "kind",
                      "at"
                    ],
                    "properties": {
                      "receipt_id": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-114>"
                      },
                      "sscc": {
                        "type": "string",
                        "description": "The carton's SSCC-18; absent when the discrepancy is not about one carton.",
                        "x-parser-schema-id": "<anonymous-schema-115>"
                      },
                      "kind": {
                        "type": "string",
                        "description": "Open string; unknown kinds route to problem-solve.",
                        "x-parser-schema-id": "<anonymous-schema-116>"
                      },
                      "expected": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-117>"
                      },
                      "actual": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-118>"
                      },
                      "at": {
                        "type": "string",
                        "format": "date-time",
                        "x-parser-schema-id": "<anonymous-schema-119>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-113>"
                  }
                },
                "x-parser-schema-id": "<anonymous-schema-112>"
              }
            ],
            "x-parser-schema-id": "CartonDiscrepancyRaisedEvent"
          },
          "examples": [
            {
              "name": "caseQtyMismatch",
              "summary": "A case declared 12 units but 10 were counted.",
              "payload": {
                "specversion": "1.0",
                "id": "5b2f0c1e-7a44-4b58-8f5d-2f6c1a9d3e10",
                "source": "/warehouse/inbound-receiving",
                "type": "com.warehouse.wms.inbound-receiving.receipt.CartonDiscrepancyRaised",
                "subject": "rcpt-77",
                "time": "2026-10-24T09:00:00Z",
                "datacontenttype": "application/json",
                "dataschema": "urn:warehouse:inbound-receiving:events:CartonDiscrepancyRaised:v1",
                "data": {
                  "receipt_id": "rcpt-77",
                  "sscc": "340123450000000013",
                  "kind": "CaseQtyMismatch",
                  "expected": "12",
                  "actual": "10",
                  "at": "2026-10-24T09:00:00Z"
                }
              }
            }
          ]
        }
      }
    },
    "warehouse.yard-management.events": {
      "description": "yard-management's integration topic (ADR 0010). This service consumes\nONLY `VisitRejected`, `SealExceptionRaised`, `TrailerDwellExceeded` and\n`YardCheckClosed` under a stable consumer group read from env\n`YARD_MANAGEMENT_EXCEPTIONS_CONSUMER_GROUP`. Every other type (the\nproducer's analytics-heavy surface) is ignored. The contracts below are\npinned consumer-first from the producer's published contract.\n",
      "publish": {
        "operationId": "consumeYardManagementEvents",
        "summary": "Consume yard exceptions as routed cases.",
        "description": "One case per visit (VisitRejected), per trailer raise (SealExceptionRaised,\nTrailerDwellExceeded) and per discrepancy (YardCheckClosed). Each\nsource type is its own policy (default queue `yard-supervisor`,\nmigration 0004). The CloudEvents `id` claim and the effect commit in\none transaction; a yard check claims its id once for all of its cases.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "VisitRejected",
              "title": "VisitRejected (consumed, yard-management)",
              "summary": "A yard visit was refused at the gate.",
              "description": "`type` = `com.warehouse.wms.yard-management.yardvisit.VisitRejected`,\nsource `/warehouse/yard-management`, subject and Kafka key = the visit\nid. Dedup subject = `visit_id`; the site is `site_id`. ADR 0010.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "visit_id",
                          "site_id",
                          "reason",
                          "rejected_at"
                        ],
                        "properties": {
                          "visit_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-122>"
                          },
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-123>"
                          },
                          "carrier_scac": {
                            "type": [
                              "string",
                              "null"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-124>"
                          },
                          "appointment_id": {
                            "type": [
                              "string",
                              "null"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-125>"
                          },
                          "reason": {
                            "type": "string",
                            "description": "APPOINTMENT_REQUIRED, UNKNOWN_APPOINTMENT, SEAL_MISMATCH, TRAILER_ALREADY_ON_SITE or SITE_REQUEST; kept in the frozen payload, not routed on.",
                            "x-parser-schema-id": "<anonymous-schema-126>"
                          },
                          "rejected_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-127>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-121>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-120>"
                  }
                ],
                "x-parser-schema-id": "VisitRejectedEvent"
              },
              "examples": [
                {
                  "name": "sealMismatch",
                  "summary": "A seal mismatch refused the visit.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "0a1f6c52-3d7e-4c1b-9a10-7e2b5d6c8f01",
                    "source": "/warehouse/yard-management",
                    "type": "com.warehouse.wms.yard-management.yardvisit.VisitRejected",
                    "subject": "visit-3f9a",
                    "time": "2026-11-05T08:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:yard-management:events:VisitRejected:v1",
                    "data": {
                      "visit_id": "visit-3f9a",
                      "site_id": "SITE-1",
                      "carrier_scac": "ABCD",
                      "appointment_id": "appt-77c1",
                      "reason": "SEAL_MISMATCH",
                      "rejected_at": "2026-11-05T08:00:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "SealExceptionRaised",
              "title": "SealExceptionRaised (consumed, yard-management)",
              "summary": "A trailer seal differs from the one the carrier declared.",
              "description": "`type` = `com.warehouse.wms.yard-management.trailer.SealExceptionRaised`,\nsource `/warehouse/yard-management`, subject and Kafka key = the trailer\nid. Dedup subject = `<trailer_id>/<raised_at>` (a later visit of the\nsame trailer is its own case; the same raise re-published touches).\nADR 0010.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "trailer_id",
                          "site_id",
                          "raised_at"
                        ],
                        "properties": {
                          "trailer_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-130>"
                          },
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-131>"
                          },
                          "appointment_id": {
                            "type": [
                              "string",
                              "null"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-132>"
                          },
                          "expected_seal_number": {
                            "type": [
                              "string",
                              "null"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-133>"
                          },
                          "found_seal_number": {
                            "type": [
                              "string",
                              "null"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-134>"
                          },
                          "raised_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-135>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-129>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-128>"
                  }
                ],
                "x-parser-schema-id": "SealExceptionRaisedEvent"
              },
              "examples": [
                {
                  "name": "sealMismatch",
                  "summary": "Expected seal S-1001, found S-2002.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "1b2e7d63-4e8f-4d2c-8b21-8f3c6e7d9a02",
                    "source": "/warehouse/yard-management",
                    "type": "com.warehouse.wms.yard-management.trailer.SealExceptionRaised",
                    "subject": "trl-5d20",
                    "time": "2026-11-05T08:30:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:yard-management:events:SealExceptionRaised:v1",
                    "data": {
                      "trailer_id": "trl-5d20",
                      "site_id": "SITE-1",
                      "appointment_id": "appt-77c1",
                      "expected_seal_number": "S-1001",
                      "found_seal_number": "S-2002",
                      "raised_at": "2026-11-05T08:30:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "TrailerDwellExceeded",
              "title": "TrailerDwellExceeded (consumed, yard-management)",
              "summary": "A trailer stayed on site past its dwell threshold.",
              "description": "`type` = `com.warehouse.wms.yard-management.trailer.TrailerDwellExceeded`,\nsource `/warehouse/yard-management`, subject and Kafka key = the trailer\nid. The payload carries no instant: the dedup subject is\n`<trailer_id>/<CloudEvents time>` (the producer raises once per\ntrailer and threshold crossing). ADR 0010.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "trailer_id",
                          "site_id",
                          "dwell_minutes",
                          "threshold_minutes"
                        ],
                        "properties": {
                          "trailer_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-138>"
                          },
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-139>"
                          },
                          "kind": {
                            "type": "string",
                            "description": "The trailer kind whose threshold was crossed (DRY_VAN, REEFER, FLATBED, CONTAINER).",
                            "x-parser-schema-id": "<anonymous-schema-140>"
                          },
                          "dwell_minutes": {
                            "type": "integer",
                            "minimum": 0,
                            "x-parser-schema-id": "<anonymous-schema-141>"
                          },
                          "threshold_minutes": {
                            "type": "integer",
                            "minimum": 0,
                            "x-parser-schema-id": "<anonymous-schema-142>"
                          },
                          "location_code": {
                            "type": [
                              "string",
                              "null"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-143>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-137>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-136>"
                  }
                ],
                "x-parser-schema-id": "TrailerDwellExceededEvent"
              },
              "examples": [
                {
                  "name": "dryVan",
                  "summary": "A dry van 120 minutes past its threshold.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "2c3f8e74-5f90-4e3d-9c32-9a4d7f8eab03",
                    "source": "/warehouse/yard-management",
                    "type": "com.warehouse.wms.yard-management.trailer.TrailerDwellExceeded",
                    "subject": "trl-5d20",
                    "time": "2026-11-05T09:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:yard-management:events:TrailerDwellExceeded:v1",
                    "data": {
                      "trailer_id": "trl-5d20",
                      "site_id": "SITE-1",
                      "kind": "DRY_VAN",
                      "dwell_minutes": 3000,
                      "threshold_minutes": 2880,
                      "location_code": "SPOT-04"
                    }
                  }
                }
              ]
            },
            {
              "name": "YardCheckClosed",
              "title": "YardCheckClosed (consumed, yard-management)",
              "summary": "A yard audit closed; each discrepancy becomes its own case.",
              "description": "`type` = `com.warehouse.wms.yard-management.yardcheck.YardCheckClosed`,\nsource `/warehouse/yard-management`, subject and Kafka key = the yard\ncheck id. ONE case per entry of `discrepancies`, keyed\n`<yard_check_id>/<kind>/<location_code>/<trailer_id, else unit_number,\nelse ->`; the CloudEvents `id` is claimed once for the whole check. A\ncheck without discrepancies opens nothing. ADR 0010.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "yard_check_id",
                          "site_id",
                          "closed_at",
                          "discrepancies"
                        ],
                        "properties": {
                          "yard_check_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-146>"
                          },
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-147>"
                          },
                          "closed_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-148>"
                          },
                          "discrepancies": {
                            "type": "array",
                            "description": "One case per entry. May be empty (a clean check).",
                            "items": {
                              "type": "object",
                              "required": [
                                "kind",
                                "location_code"
                              ],
                              "properties": {
                                "kind": {
                                  "type": "string",
                                  "description": "MISSING, UNEXPECTED or WRONG_LOCATION today; any non-blank string is accepted.",
                                  "x-parser-schema-id": "<anonymous-schema-151>"
                                },
                                "location_code": {
                                  "type": "string",
                                  "x-parser-schema-id": "<anonymous-schema-152>"
                                },
                                "trailer_id": {
                                  "type": [
                                    "string",
                                    "null"
                                  ],
                                  "x-parser-schema-id": "<anonymous-schema-153>"
                                },
                                "unit_number": {
                                  "type": [
                                    "string",
                                    "null"
                                  ],
                                  "x-parser-schema-id": "<anonymous-schema-154>"
                                }
                              },
                              "x-parser-schema-id": "<anonymous-schema-150>"
                            },
                            "x-parser-schema-id": "<anonymous-schema-149>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-145>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-144>"
                  }
                ],
                "x-parser-schema-id": "YardCheckClosedEvent"
              },
              "examples": [
                {
                  "name": "twoFindings",
                  "summary": "One trailer missing, one unexpected.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "3d409f85-6aa1-4f4e-8d43-ab5e809fbc04",
                    "source": "/warehouse/yard-management",
                    "type": "com.warehouse.wms.yard-management.yardcheck.YardCheckClosed",
                    "subject": "yck-9e41",
                    "time": "2026-11-05T11:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:yard-management:events:YardCheckClosed:v1",
                    "data": {
                      "yard_check_id": "yck-9e41",
                      "site_id": "SITE-1",
                      "closed_at": "2026-11-05T11:00:00Z",
                      "discrepancies": [
                        {
                          "kind": "MISSING",
                          "location_code": "SPOT-01",
                          "trailer_id": "trl-5d20",
                          "unit_number": "TR100"
                        },
                        {
                          "kind": "UNEXPECTED",
                          "location_code": "SPOT-02",
                          "trailer_id": null,
                          "unit_number": "TR200"
                        }
                      ]
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.dock-scheduling.events": {
      "description": "dock-scheduling's integration topic (ADR 0010). This service consumes\nONLY `DockAppointmentNoShow` under a stable consumer group read from env\n`DOCK_SCHEDULING_EXCEPTIONS_CONSUMER_GROUP`. Every other type on the\ntopic (bookings, reschedules, cancellations, door closures) is ignored.\n",
      "publish": {
        "operationId": "consumeDockSchedulingEvents",
        "summary": "Consume appointment no-shows as dock-planner cases.",
        "description": "One case per appointment id; the policy is the source type's own\n(default queue `dock-planner`, migration 0004). The CloudEvents `id`\nclaim and the effect commit in one transaction.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "name": "DockAppointmentNoShow",
          "title": "DockAppointmentNoShow (consumed, dock-scheduling)",
          "summary": "A carrier missed its dock appointment window.",
          "description": "`type` =\n`com.warehouse.wms.dock-scheduling.dockappointment.DockAppointmentNoShow`,\nsource `/warehouse/dock-scheduling`, subject and Kafka key = the\nappointment id. Dedup subject = `appointment_id`; NO_SHOW is terminal in\ndock-scheduling, so one case per appointment. ADR 0010.\n",
          "contentType": "application/cloudevents+json",
          "tags": [
            {
              "name": "consumed"
            }
          ],
          "payload": {
            "allOf": [
              "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
              {
                "type": "object",
                "properties": {
                  "data": {
                    "type": "object",
                    "required": [
                      "appointment_id",
                      "site_id"
                    ],
                    "properties": {
                      "appointment_id": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-157>"
                      },
                      "site_id": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-158>"
                      },
                      "door_code": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-159>"
                      },
                      "direction": {
                        "type": "string",
                        "enum": [
                          "INBOUND",
                          "OUTBOUND"
                        ],
                        "x-parser-schema-id": "<anonymous-schema-160>"
                      },
                      "carrier_scac": {
                        "type": [
                          "string",
                          "null"
                        ],
                        "x-parser-schema-id": "<anonymous-schema-161>"
                      },
                      "window_end": {
                        "type": "string",
                        "format": "date-time",
                        "x-parser-schema-id": "<anonymous-schema-162>"
                      },
                      "version": {
                        "type": "integer",
                        "minimum": 1,
                        "x-parser-schema-id": "<anonymous-schema-163>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-156>"
                  }
                },
                "x-parser-schema-id": "<anonymous-schema-155>"
              }
            ],
            "x-parser-schema-id": "DockAppointmentNoShowEvent"
          },
          "examples": [
            {
              "name": "inbound",
              "summary": "An inbound appointment whose grace period lapsed.",
              "payload": {
                "specversion": "1.0",
                "id": "4e51a096-7bb2-405f-9e54-bc6f91a0cd05",
                "source": "/warehouse/dock-scheduling",
                "type": "com.warehouse.wms.dock-scheduling.dockappointment.DockAppointmentNoShow",
                "subject": "appt-77c1",
                "time": "2026-11-05T11:00:00Z",
                "datacontenttype": "application/json",
                "dataschema": "urn:warehouse:dock-scheduling:events:DockAppointmentNoShow:v1",
                "data": {
                  "appointment_id": "appt-77c1",
                  "site_id": "SITE-1",
                  "door_code": "DOOR-03",
                  "direction": "INBOUND",
                  "carrier_scac": "ABCD",
                  "window_end": "2026-11-05T10:00:00Z",
                  "version": 3
                }
              }
            }
          ]
        }
      }
    },
    "warehouse.material-flow-control.events": {
      "description": "material-flow-control's integration topic (ADR 0016). This service consumes\nONLY `ContainerSentToClarification` and `TransportFailed`, under a stable\nconsumer group, and only while `MATERIAL_FLOW_CONTROL_EXCEPTIONS_MODE` is on\n(the mode is off by default and the policy migration is inert while it is).\nEvery other type on the topic is skipped, never dead-lettered.\n",
      "publish": {
        "operationId": "consumeMaterialFlowControlEvents",
        "summary": "Consume held containers and failed transports as wcs-operations cases.",
        "description": "`ContainerSentToClarification` opens one case per held container (subject\n`container_id`); a repeat is a touch. `TransportFailed` opens one case per\ntransport order for the reasons ADR 0016 lists. The CloudEvents `id` claim\nand the effect commit in one transaction.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "ContainerSentToClarification",
              "title": "ContainerSentToClarification (consumed, material-flow-control)",
              "summary": "A container is held at clarification and is never dispatched until resolved.",
              "description": "`type` =\n`com.warehouse.wes.material-flow-control.containertrack.ContainerSentToClarification`,\nsource `/warehouse/material-flow-control`, subject and Kafka key = the\ncontainer id. Dedup subject = `container_id`, site empty; an already-held\ncontainer raises no second event upstream, so a repeat is a touch. ADR 0016.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "container_id",
                          "reason",
                          "detected_at_location",
                          "sent_at"
                        ],
                        "properties": {
                          "container_id": {
                            "type": "string",
                            "description": "The held container; the dedup subject.",
                            "x-parser-schema-id": "<anonymous-schema-166>"
                          },
                          "transport_order_id": {
                            "type": "string",
                            "description": "The transport whose leg found the problem; may name an internal clarification move.",
                            "x-parser-schema-id": "<anonymous-schema-167>"
                          },
                          "transport_request_id": {
                            "type": "string",
                            "description": "Absent for an internal clarification move.",
                            "x-parser-schema-id": "<anonymous-schema-168>"
                          },
                          "reason": {
                            "type": "string",
                            "enum": [
                              "NO_READ",
                              "MISMATCH",
                              "CONTAINER_NOT_AT_SOURCE",
                              "CONTAINER_NOT_AT_PORT",
                              "STORAGE_MAP_MISMATCH",
                              "CONTAINER_ON_FAILED_ROBOT"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-169>"
                          },
                          "scanned_container_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-170>"
                          },
                          "detected_at_location": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-171>"
                          },
                          "clarification_point": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-172>"
                          },
                          "sent_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-173>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-165>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-164>"
                  }
                ],
                "x-parser-schema-id": "ContainerSentToClarificationEvent"
              },
              "examples": [
                {
                  "name": "mismatch",
                  "summary": "A scan mismatch held the container at clarification.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "6a3f2c1e-0000-4000-8000-000000000006",
                    "source": "/warehouse/material-flow-control",
                    "type": "com.warehouse.wes.material-flow-control.containertrack.ContainerSentToClarification",
                    "subject": "TOTE-4",
                    "time": "2026-11-20T08:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:material-flow-control:events:ContainerSentToClarification:v1",
                    "data": {
                      "container_id": "TOTE-4",
                      "transport_order_id": "to-4",
                      "transport_request_id": "task-4.1",
                      "reason": "MISMATCH",
                      "scanned_container_id": "TOTE-9",
                      "detected_at_location": "WH1-AUTO-ASRS-ASRS1-01-00-OUT1",
                      "clarification_point": "WH1-CLR-CLR1",
                      "sent_at": "2026-11-20T08:00:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "TransportFailed",
              "title": "TransportFailed (consumed, material-flow-control)",
              "summary": "An accepted transport request ended without delivering its container.",
              "description": "`type` =\n`com.warehouse.wes.material-flow-control.transportorder.TransportFailed`,\nsource `/warehouse/material-flow-control`, subject and Kafka key = the\ntransport order id. Dedup subject = `transport_order_id`. Cases open for\n`SUBSYSTEM_FAULT` and `TIMEOUT`; `CLARIFICATION` and `CANCELLED` are skipped\n(the clarification has its own fact). ADR 0016.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "transport_order_id",
                          "transport_request_id",
                          "container_id",
                          "purpose",
                          "reason",
                          "failed_at"
                        ],
                        "properties": {
                          "transport_order_id": {
                            "type": "string",
                            "description": "The failed order; the dedup subject.",
                            "x-parser-schema-id": "<anonymous-schema-176>"
                          },
                          "transport_request_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-177>"
                          },
                          "container_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-178>"
                          },
                          "purpose": {
                            "type": "string",
                            "enum": [
                              "PICK",
                              "PUTAWAY",
                              "REPLENISH",
                              "OUTBOUND",
                              "RETURN"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-179>"
                          },
                          "reason": {
                            "type": "string",
                            "enum": [
                              "CLARIFICATION",
                              "SUBSYSTEM_FAULT",
                              "CANCELLED",
                              "TIMEOUT"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-180>"
                          },
                          "subsystem_reason": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-181>"
                          },
                          "container_location": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-182>"
                          },
                          "failed_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-183>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-175>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-174>"
                  }
                ],
                "x-parser-schema-id": "TransportFailedEvent"
              },
              "examples": [
                {
                  "name": "subsystem-fault",
                  "summary": "A robot fault failed the transport.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "6a3f2c1e-0000-4000-8000-000000000005",
                    "source": "/warehouse/material-flow-control",
                    "type": "com.warehouse.wes.material-flow-control.transportorder.TransportFailed",
                    "subject": "to-2",
                    "time": "2026-11-20T08:05:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:material-flow-control:events:TransportFailed:v1",
                    "data": {
                      "transport_order_id": "to-2",
                      "transport_request_id": "task-2.1",
                      "container_id": "TOTE-2",
                      "purpose": "PICK",
                      "reason": "SUBSYSTEM_FAULT",
                      "subsystem_reason": "ROBOT_BLOCKED",
                      "container_location": "WH1-AUTO-ASRS-ASRS1-01-00-OUT1",
                      "failed_at": "2026-11-20T08:05:00Z"
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.inventory.events": {
      "description": "inventory-storage's integration topic. This service reads it under TWO\nstable consumer groups. `INVENTORY_EXCEPTIONS_CONSUMER_GROUP` consumes\n`DiscrepancyDetected` and `ItemUnlocated` (both arrive here only after\nthe producer's promotion PR; the contracts below are pinned\nconsumer-first). `HELD_STOCK_EXCEPTIONS_CONSUMER_GROUP` (ADR 0012)\nconsumes the held-stock facts `StockHeld`, `StockReleased` and\n`StockDispositioned`: every held unit gets exactly one open case,\nauto-resolved when the hold ends. The first group also consumes\n`StagedHoldShortfall` (ADR 0018): one case per held receipt line whose\nhold asked for more units than were still staged. Every other type on\nthe topic is ignored by both groups.\n",
      "publish": {
        "operationId": "consumeInventoryEvents",
        "summary": "Consume count discrepancies, unlocated stock and held-stock facts.",
        "description": "A short count (`DiscrepancyDetected`) and the stock it could not find\n(`ItemUnlocated`) each open or touch their own case. A `StockHeld`\nfact opens ONE case per held unit id (a re-emitted hold touches it);\na closing disposition (`RELEASE`, `RETURN_TO_VENDOR`, `SCRAP`) or a\nrelease auto-resolves it with the outcome in the resolution note,\nwhile a `REWORK` disposition keeps the unit held and the case open\n(the arrival is recorded as an occurrence). A `StagedHoldShortfall`\nopens or touches the case of its receipt line (`receipt_id` and\n`line_no`, not the SKU subject). Each shortfall is its own decision\n(one per hold): on an open case the touch records the latest payload,\nand after the case is resolved the next shortfall opens a new case. A\npayload with no receipt id or no positive line number is\ndead-lettered. The CloudEvents `id` claim and\nthe effect commit in one transaction.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "DiscrepancyDetected",
              "title": "DiscrepancyDetected (consumed, inventory-storage)",
              "summary": "A cycle count found the bin did not match system records.",
              "description": "PENDING PRODUCER PROMOTION P1: analytics-only today; arrives on\n`warehouse.inventory.events` (dataschema\n`urn:warehouse:inventory-storage:events:DiscrepancyDetected:v1`) once\nthe producer's promotion PR merges. `type` =\n`com.warehouse.wms.inventory-storage.bin.DiscrepancyDetected`, source\n`/warehouse/inventory-storage`. Subject and Kafka key = the bin id.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "bin_id",
                          "counted",
                          "system"
                        ],
                        "properties": {
                          "bin_id": {
                            "type": "string",
                            "description": "The bin whose count did not match system records.",
                            "x-parser-schema-id": "<anonymous-schema-186>"
                          },
                          "counted": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Quantity physically counted in the bin.",
                            "x-parser-schema-id": "<anonymous-schema-187>"
                          },
                          "system": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Quantity the system believed was in the bin.",
                            "x-parser-schema-id": "<anonymous-schema-188>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-185>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-184>"
                  }
                ],
                "x-parser-schema-id": "DiscrepancyDetectedEvent"
              },
              "examples": [
                {
                  "name": "binCountShort",
                  "summary": "Bin A-12-3 counted at 47 units against a system record of 50.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "c2a90b76-8e34-4f51-9d07-4b6e1c8a37f9",
                    "source": "/warehouse/inventory-storage",
                    "type": "com.warehouse.wms.inventory-storage.bin.DiscrepancyDetected",
                    "subject": "A-12-3",
                    "time": "2026-08-21T23:00:01Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:inventory-storage:events:DiscrepancyDetected:v1",
                    "data": {
                      "bin_id": "A-12-3",
                      "counted": 47,
                      "system": 50
                    }
                  }
                }
              ]
            },
            {
              "name": "ItemUnlocated",
              "title": "ItemUnlocated (consumed, inventory-storage)",
              "summary": "A physical item's bin is no longer known; the stock is lost.",
              "description": "PENDING PRODUCER PROMOTION P1: analytics-only today; arrives on\n`warehouse.inventory.events` (dataschema\n`urn:warehouse:inventory-storage:events:ItemUnlocated:v1`) once the\nproducer's promotion PR merges. `type` =\n`com.warehouse.wms.inventory-storage.stock.ItemUnlocated`, source\n`/warehouse/inventory-storage`. Subject = the stock unit id, Kafka key\n= the SKU.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "stock_unit_id",
                          "sku",
                          "bin_id",
                          "quantity"
                        ],
                        "properties": {
                          "stock_unit_id": {
                            "type": "string",
                            "description": "The StockUnit flagged Unlocated.",
                            "x-parser-schema-id": "<anonymous-schema-191>"
                          },
                          "sku": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-192>"
                          },
                          "bin_id": {
                            "type": "string",
                            "description": "The bin the stock was believed to be in.",
                            "x-parser-schema-id": "<anonymous-schema-193>"
                          },
                          "quantity": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "Quantity that could not be accounted for.",
                            "x-parser-schema-id": "<anonymous-schema-194>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-190>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-189>"
                  }
                ],
                "x-parser-schema-id": "ItemUnlocatedEvent"
              },
              "examples": [
                {
                  "name": "shortCountUnlocatedStock",
                  "summary": "Three units of SKU-1001 could not be found in bin A-12-3.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7e0d5a83-4f19-42b7-a3c6-8b1e9d2f0c45",
                    "source": "/warehouse/inventory-storage",
                    "type": "com.warehouse.wms.inventory-storage.stock.ItemUnlocated",
                    "subject": "su-7781",
                    "time": "2026-08-21T23:00:02Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:inventory-storage:events:ItemUnlocated:v1",
                    "data": {
                      "stock_unit_id": "su-7781",
                      "sku": "SKU-1001",
                      "bin_id": "A-12-3",
                      "quantity": 3
                    }
                  }
                }
              ]
            },
            {
              "name": "StagedHoldShortfall",
              "title": "StagedHoldShortfall (consumed, inventory-storage)",
              "summary": "A receiving hold asked for more units than were still staged; a person decides about the rest.",
              "description": "`type` = `com.warehouse.wms.inventory-storage.stock.StagedHoldShortfall`,\nsource `/warehouse/inventory-storage`, dataschema\n`urn:warehouse:inventory-storage:events:StagedHoldShortfall:v1`.\nSubject and Kafka key = the SKU. The case is keyed on the held receipt\nline, `<receipt_id>/<line_no>`, with an empty site (ADR 0018). The\nproducer raises one shortfall per hold, so each is its own decision:\na shortfall for an OPEN case touches it and the case records this\npayload (the latest quantities); a shortfall for a line whose latest\ncase is RESOLVED opens a new case. Unknown fields are ignored.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "sku",
                          "reason",
                          "receipt_id",
                          "asn_number",
                          "line_no",
                          "requested_quantity",
                          "moved_quantity",
                          "shortfall_quantity",
                          "at"
                        ],
                        "properties": {
                          "sku": {
                            "type": "string",
                            "description": "The SKU of the held line (the subject).",
                            "x-parser-schema-id": "<anonymous-schema-197>"
                          },
                          "owner_ref": {
                            "type": "string",
                            "description": "Owner of the stock; absent for fleet-owned stock.",
                            "x-parser-schema-id": "<anonymous-schema-198>"
                          },
                          "reason": {
                            "type": "string",
                            "enum": [
                              "QC_PENDING",
                              "SUSPECT"
                            ],
                            "description": "The receiving hold reason.",
                            "x-parser-schema-id": "<anonymous-schema-199>"
                          },
                          "receipt_id": {
                            "type": "string",
                            "description": "The inbound receipt of the held line (first part of the case subject).",
                            "x-parser-schema-id": "<anonymous-schema-200>"
                          },
                          "asn_number": {
                            "type": "string",
                            "description": "The ASN of the receipt.",
                            "x-parser-schema-id": "<anonymous-schema-201>"
                          },
                          "line_no": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "The receipt line (second part of the case subject).",
                            "x-parser-schema-id": "<anonymous-schema-202>"
                          },
                          "requested_quantity": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "Good units the hold named.",
                            "x-parser-schema-id": "<anonymous-schema-203>"
                          },
                          "moved_quantity": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Units that were still staged and moved into held stock.",
                            "x-parser-schema-id": "<anonymous-schema-204>"
                          },
                          "shortfall_quantity": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "Units not held (already stowed or never staged).",
                            "x-parser-schema-id": "<anonymous-schema-205>"
                          },
                          "held_unit_id": {
                            "type": "string",
                            "description": "The held unit the moved units went to; absent when nothing moved.",
                            "x-parser-schema-id": "<anonymous-schema-206>"
                          },
                          "at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-207>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-196>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-195>"
                  }
                ],
                "x-parser-schema-id": "StagedHoldShortfallEvent"
              },
              "examples": [
                {
                  "name": "partlyStowed",
                  "summary": "Two of five held units were still staged; three were already stowed.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "0b7c4a1e-2f3d-4e5a-8b6c-7d8e9f0a1b2c",
                    "source": "/warehouse/inventory-storage",
                    "type": "com.warehouse.wms.inventory-storage.stock.StagedHoldShortfall",
                    "subject": "SKU-1",
                    "time": "2026-08-21T22:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:inventory-storage:events:StagedHoldShortfall:v1",
                    "data": {
                      "sku": "SKU-1",
                      "owner_ref": "seller-a",
                      "reason": "SUSPECT",
                      "receipt_id": "R-1",
                      "asn_number": "ASN-1",
                      "line_no": 2,
                      "requested_quantity": 5,
                      "moved_quantity": 2,
                      "shortfall_quantity": 3,
                      "held_unit_id": "hu-1",
                      "at": "2026-08-21T22:00:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "StockHeld",
              "title": "StockHeld (consumed, inventory-storage)",
              "summary": "A unit of stock was booked HELD; no usable quantity until dispositioned.",
              "description": "Consumed under `HELD_STOCK_EXCEPTIONS_CONSUMER_GROUP` (ADR 0012; the\nproducer's own contract is inventory-storage ADR 0052). `type` =\n`com.warehouse.wms.inventory-storage.stock.StockHeld`, source\n`/warehouse/inventory-storage`, dataschema\n`urn:warehouse:inventory-storage:events:StockHeld:v1`. Subject =\nKafka key = the held unit id. ONE case opens per held unit id: the\npayload (sku, quantity, hold reason, receipt/ASN/line source) is\nfrozen on it; a re-emitted hold touches the same case.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "held_unit_id",
                          "sku",
                          "quantity",
                          "reason",
                          "receipt_id",
                          "asn_number",
                          "line_no",
                          "held_at"
                        ],
                        "properties": {
                          "held_unit_id": {
                            "type": "string",
                            "description": "The held unit id (the subject).",
                            "x-parser-schema-id": "<anonymous-schema-210>"
                          },
                          "sku": {
                            "type": "string",
                            "description": "The SKU held.",
                            "x-parser-schema-id": "<anonymous-schema-211>"
                          },
                          "quantity": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "Eaches held.",
                            "x-parser-schema-id": "<anonymous-schema-212>"
                          },
                          "reason": {
                            "type": "string",
                            "enum": [
                              "DAMAGED",
                              "QC_PENDING",
                              "SUSPECT",
                              "OTHER"
                            ],
                            "description": "Why it is held.",
                            "x-parser-schema-id": "<anonymous-schema-213>"
                          },
                          "receipt_id": {
                            "type": "string",
                            "description": "The inbound receipt the quantity came from.",
                            "x-parser-schema-id": "<anonymous-schema-214>"
                          },
                          "asn_number": {
                            "type": "string",
                            "description": "The ASN of the receipt.",
                            "x-parser-schema-id": "<anonymous-schema-215>"
                          },
                          "line_no": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "The receipt line.",
                            "x-parser-schema-id": "<anonymous-schema-216>"
                          },
                          "owner_ref": {
                            "type": "string",
                            "description": "Owner of the stock. Omitted for fleet-owned stock.",
                            "x-parser-schema-id": "<anonymous-schema-217>"
                          },
                          "sscc": {
                            "type": "string",
                            "description": "The carton SSCC of the line. Omitted when it had none.",
                            "x-parser-schema-id": "<anonymous-schema-218>"
                          },
                          "held_at": {
                            "type": "string",
                            "format": "date-time",
                            "description": "When the unit was held.",
                            "x-parser-schema-id": "<anonymous-schema-219>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-209>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-208>"
                  }
                ],
                "x-parser-schema-id": "StockHeldEvent"
              },
              "examples": [
                {
                  "name": "damagedLineHeld",
                  "summary": "Four damaged units of SKU-9 booked as a held unit off receipt rcpt-77 line 2.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "8f1e6b94-2a57-4c38-9d47-0c2f8e3a1b56",
                    "source": "/warehouse/inventory-storage",
                    "type": "com.warehouse.wms.inventory-storage.stock.StockHeld",
                    "subject": "hu-4471",
                    "time": "2026-11-12T09:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:inventory-storage:events:StockHeld:v1",
                    "data": {
                      "held_unit_id": "hu-4471",
                      "sku": "SKU-9",
                      "quantity": 4,
                      "reason": "DAMAGED",
                      "receipt_id": "rcpt-77",
                      "asn_number": "ASN-88",
                      "line_no": 2,
                      "held_at": "2026-11-12T09:00:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "StockReleased",
              "title": "StockReleased (consumed, inventory-storage)",
              "summary": "A held unit was released; the quantity re-enters stock as a fresh staged receipt.",
              "description": "Consumed under `HELD_STOCK_EXCEPTIONS_CONSUMER_GROUP` (ADR 0012).\nThe producer raises it ONLY on a `RELEASE` disposition, in addition\nto `StockDispositioned` (inventory-storage ADR 0052), so in practice\nit arrives as the second fact of a pair whose first fact already\nclosed the case; handling it as a close in its own right covers\neither arrival order. It auto-resolves the held unit's case with a\nreleased note. `type` =\n`com.warehouse.wms.inventory-storage.stock.StockReleased`, subject =\nKafka key = the held unit id.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "held_unit_id",
                          "sku",
                          "quantity",
                          "receipt_id",
                          "asn_number",
                          "line_no",
                          "released_at"
                        ],
                        "properties": {
                          "held_unit_id": {
                            "type": "string",
                            "description": "The held unit id (the subject).",
                            "x-parser-schema-id": "<anonymous-schema-222>"
                          },
                          "sku": {
                            "type": "string",
                            "description": "The SKU held.",
                            "x-parser-schema-id": "<anonymous-schema-223>"
                          },
                          "quantity": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "Eaches released.",
                            "x-parser-schema-id": "<anonymous-schema-224>"
                          },
                          "receipt_id": {
                            "type": "string",
                            "description": "The inbound receipt the quantity came from.",
                            "x-parser-schema-id": "<anonymous-schema-225>"
                          },
                          "asn_number": {
                            "type": "string",
                            "description": "The ASN of the receipt.",
                            "x-parser-schema-id": "<anonymous-schema-226>"
                          },
                          "line_no": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "The receipt line.",
                            "x-parser-schema-id": "<anonymous-schema-227>"
                          },
                          "released_at": {
                            "type": "string",
                            "format": "date-time",
                            "description": "When the unit was released.",
                            "x-parser-schema-id": "<anonymous-schema-228>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-221>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-220>"
                  }
                ],
                "x-parser-schema-id": "StockReleasedEvent"
              },
              "examples": [
                {
                  "name": "releasedBackToStock",
                  "summary": "The held unit was released; the case auto-resolves.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "9a2f7c85-3b68-4d49-8e5f-1d309f4b2c67",
                    "source": "/warehouse/inventory-storage",
                    "type": "com.warehouse.wms.inventory-storage.stock.StockReleased",
                    "subject": "hu-4471",
                    "time": "2026-11-12T10:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:inventory-storage:events:StockReleased:v1",
                    "data": {
                      "held_unit_id": "hu-4471",
                      "sku": "SKU-9",
                      "quantity": 4,
                      "receipt_id": "rcpt-77",
                      "asn_number": "ASN-88",
                      "line_no": 2,
                      "released_at": "2026-11-12T10:00:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "StockDispositioned",
              "title": "StockDispositioned (consumed, inventory-storage)",
              "summary": "A disposition was decided for a held unit.",
              "description": "Consumed under `HELD_STOCK_EXCEPTIONS_CONSUMER_GROUP` (ADR 0012).\nRaised for all four dispositions (inventory-storage ADR 0052):\n`RELEASE`, `RETURN_TO_VENDOR` and `SCRAP` end the hold, so the case\nauto-resolves with the disposition in the resolution note; `REWORK`\nKEEPS the unit held, so the case stays open and the arrival is\nrecorded as an occurrence. `type` =\n`com.warehouse.wms.inventory-storage.stock.StockDispositioned`,\nsubject = Kafka key = the held unit id.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "held_unit_id",
                          "sku",
                          "quantity",
                          "disposition",
                          "reason",
                          "receipt_id",
                          "asn_number",
                          "line_no",
                          "decided_at"
                        ],
                        "properties": {
                          "held_unit_id": {
                            "type": "string",
                            "description": "The held unit id (the subject).",
                            "x-parser-schema-id": "<anonymous-schema-231>"
                          },
                          "sku": {
                            "type": "string",
                            "description": "The SKU held.",
                            "x-parser-schema-id": "<anonymous-schema-232>"
                          },
                          "quantity": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "Eaches dispositioned.",
                            "x-parser-schema-id": "<anonymous-schema-233>"
                          },
                          "disposition": {
                            "type": "string",
                            "enum": [
                              "RELEASE",
                              "RETURN_TO_VENDOR",
                              "SCRAP",
                              "REWORK"
                            ],
                            "description": "The decision.",
                            "x-parser-schema-id": "<anonymous-schema-234>"
                          },
                          "reason": {
                            "type": "string",
                            "enum": [
                              "DAMAGED",
                              "QC_PENDING",
                              "SUSPECT",
                              "OTHER"
                            ],
                            "description": "The hold reason after the decision.",
                            "x-parser-schema-id": "<anonymous-schema-235>"
                          },
                          "receipt_id": {
                            "type": "string",
                            "description": "The inbound receipt the quantity came from.",
                            "x-parser-schema-id": "<anonymous-schema-236>"
                          },
                          "asn_number": {
                            "type": "string",
                            "description": "The ASN of the receipt.",
                            "x-parser-schema-id": "<anonymous-schema-237>"
                          },
                          "line_no": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "The receipt line.",
                            "x-parser-schema-id": "<anonymous-schema-238>"
                          },
                          "decided_at": {
                            "type": "string",
                            "format": "date-time",
                            "description": "When it was decided.",
                            "x-parser-schema-id": "<anonymous-schema-239>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-230>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-229>"
                  }
                ],
                "x-parser-schema-id": "StockDispositionedEvent"
              },
              "examples": [
                {
                  "name": "returnedToVendor",
                  "summary": "The damaged units go back to the vendor; the case auto-resolves.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "0b3a8d96-4c79-4e5a-9f60-2e410a5c3d78",
                    "source": "/warehouse/inventory-storage",
                    "type": "com.warehouse.wms.inventory-storage.stock.StockDispositioned",
                    "subject": "hu-4471",
                    "time": "2026-11-12T10:30:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:inventory-storage:events:StockDispositioned:v1",
                    "data": {
                      "held_unit_id": "hu-4471",
                      "sku": "SKU-9",
                      "quantity": 4,
                      "disposition": "RETURN_TO_VENDOR",
                      "reason": "DAMAGED",
                      "receipt_id": "rcpt-77",
                      "asn_number": "ASN-88",
                      "line_no": 2,
                      "decided_at": "2026-11-12T10:30:00Z"
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.asrs-control.events": {
      "description": "asrs-control's integration topic (ADR 0020). This service consumes\n`StoragePositionBlocked` and `StoragePositionUnblocked` under a stable\nconsumer group read from env `ASRS_CONTROL_EXCEPTIONS_CONSUMER_GROUP`.\nEvery other type is ignored.\n",
      "publish": {
        "operationId": "consumeAsrsControlEvents",
        "summary": "Consume blocked and released storage positions.",
        "description": "A `StoragePositionBlocked` opens or touches one case per `block_id`\n(the producer never publishes the rack position; a re-block takes a\nnew id). A `StoragePositionUnblocked` auto-resolves that case; with no\ncase (it overtook its Blocked, or the block predates this consumer)\nit opens nothing and is committed past at INFO. A payload without\n`block_id` is dead-lettered. The CloudEvents `id` claim and the effect\ncommit in one transaction.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "StoragePositionBlocked",
              "title": "StoragePositionBlocked (consumed, asrs-control)",
              "summary": "A storage map mismatch took a rack position out of use until an operator releases it.",
              "description": "`type` = `com.warehouse.wes.asrs-control.positionblock.StoragePositionBlocked`,\nsource `/warehouse/asrs-control`, dataschema\n`urn:warehouse:asrs-control:events:StoragePositionBlocked:v1`. Subject\nand Kafka key = the opaque `block_id`, which keys the case (empty site,\nADR 0020). Unknown fields are ignored.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "block_id",
                          "asrs_id",
                          "storage_job_id",
                          "reason",
                          "blocked_at"
                        ],
                        "properties": {
                          "block_id": {
                            "type": "string",
                            "description": "Opaque id of the position block (the case subject). Not a rack position.",
                            "x-parser-schema-id": "<anonymous-schema-242>"
                          },
                          "asrs_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-243>"
                          },
                          "storage_job_id": {
                            "type": "string",
                            "description": "The storage job whose PLC report found the mismatch.",
                            "x-parser-schema-id": "<anonymous-schema-244>"
                          },
                          "reason": {
                            "type": "string",
                            "description": "The PLC reason (POSITION_OCCUPIED, CONTAINER_NOT_AT_POSITION, POSITION_BLOCKED) or JOB_DONE_NOT_APPLICABLE.",
                            "x-parser-schema-id": "<anonymous-schema-245>"
                          },
                          "blocked_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-246>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-241>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-240>"
                  }
                ],
                "x-parser-schema-id": "StoragePositionBlockedEvent"
              },
              "examples": [
                {
                  "name": "positionOccupied",
                  "summary": "The PLC reported POSITION_OCCUPIED for store sj-9c01.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "71111111-2222-4333-8444-555555555555",
                    "source": "/warehouse/asrs-control",
                    "type": "com.warehouse.wes.asrs-control.positionblock.StoragePositionBlocked",
                    "subject": "blk-7f21",
                    "time": "2026-11-20T08:08:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:asrs-control:events:StoragePositionBlocked:v1",
                    "data": {
                      "block_id": "blk-7f21",
                      "asrs_id": "ASRS1",
                      "storage_job_id": "sj-9c01",
                      "reason": "POSITION_OCCUPIED",
                      "blocked_at": "2026-11-20T08:08:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "StoragePositionUnblocked",
              "title": "StoragePositionUnblocked (consumed, asrs-control)",
              "summary": "An operator released a position block; its case auto-resolves.",
              "description": "`type` = `com.warehouse.wes.asrs-control.positionblock.StoragePositionUnblocked`,\nsource `/warehouse/asrs-control`, dataschema\n`urn:warehouse:asrs-control:events:StoragePositionUnblocked:v1`. Subject\nand Kafka key = the `block_id`. Auto-resolves the block's case (ADR\n0020); no case = nothing opened, committed past at INFO.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "block_id",
                          "asrs_id",
                          "unblocked_at"
                        ],
                        "properties": {
                          "block_id": {
                            "type": "string",
                            "description": "The block whose case auto-resolves.",
                            "x-parser-schema-id": "<anonymous-schema-249>"
                          },
                          "asrs_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-250>"
                          },
                          "unblocked_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-251>"
                          },
                          "unblocked_by": {
                            "type": "string",
                            "description": "Who released it; absent when the caller did not say.",
                            "x-parser-schema-id": "<anonymous-schema-252>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-248>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-247>"
                  }
                ],
                "x-parser-schema-id": "StoragePositionUnblockedEvent"
              },
              "examples": [
                {
                  "name": "released",
                  "summary": "An operator released blk-7f21.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "81111111-2222-4333-8444-555555555555",
                    "source": "/warehouse/asrs-control",
                    "type": "com.warehouse.wes.asrs-control.positionblock.StoragePositionUnblocked",
                    "subject": "blk-7f21",
                    "time": "2026-11-20T09:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:asrs-control:events:StoragePositionUnblocked:v1",
                    "data": {
                      "block_id": "blk-7f21",
                      "asrs_id": "ASRS1",
                      "unblocked_at": "2026-11-20T09:00:00Z",
                      "unblocked_by": "operator-7"
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.outbound-shipping.events": {
      "description": "outbound-shipping's integration topic. This service consumes ONLY\n`PackageMissedLoad` under a stable consumer group read from env\n`OUTBOUND_SHIPPING_EXCEPTIONS_CONSUMER_GROUP` (ADR 0011). Every other\ntype is ignored.\n",
      "publish": {
        "operationId": "consumeOutboundShippingEvents",
        "summary": "Consume packages that missed their load.",
        "description": "One problem-solve case per missed package: the dedup subject is the\n`package_id` (the producer raises the fact at most once per package\nand load), the site part of the key is the payload `site_id`. The\npackage, load, order, cutoff and detection instant the operator\nneeds are frozen on the case exactly as the producer shipped them.\nThe CloudEvents `id` claim and the effect commit in one transaction.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "name": "PackageMissedLoad",
          "title": "PackageMissedLoad (consumed, outbound-shipping)",
          "summary": "A package was not loaded by its cutoff or by departure.",
          "description": "`type` =\n`com.warehouse.wms.outbound-shipping.shippingpackage.PackageMissedLoad`,\nsource `/warehouse/outbound-shipping`, dataschema\n`urn:warehouse:outbound-shipping:events:PackageMissedLoad:v1`.\nSubject and Kafka key = the package id. The producer raises it at\nmost once per package and load; `source_order_id` is omitted when\nthe manifest carried none. One problem-solve case per missed\npackage (ADR 0011).\n",
          "contentType": "application/cloudevents+json",
          "tags": [
            {
              "name": "consumed"
            }
          ],
          "payload": {
            "allOf": [
              "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
              {
                "type": "object",
                "properties": {
                  "data": {
                    "type": "object",
                    "required": [
                      "package_id",
                      "load_id",
                      "site_id",
                      "cutoff",
                      "detected_at",
                      "version"
                    ],
                    "properties": {
                      "package_id": {
                        "type": "string",
                        "description": "The missed package; the dedup subject.",
                        "x-parser-schema-id": "<anonymous-schema-255>"
                      },
                      "load_id": {
                        "type": "string",
                        "description": "The load the package missed.",
                        "x-parser-schema-id": "<anonymous-schema-256>"
                      },
                      "site_id": {
                        "type": "string",
                        "description": "The site part of the dedup key.",
                        "x-parser-schema-id": "<anonymous-schema-257>"
                      },
                      "source_order_id": {
                        "type": "string",
                        "description": "Omitted when the manifest carried none.",
                        "x-parser-schema-id": "<anonymous-schema-258>"
                      },
                      "cutoff": {
                        "type": "string",
                        "format": "date-time",
                        "x-parser-schema-id": "<anonymous-schema-259>"
                      },
                      "detected_at": {
                        "type": "string",
                        "format": "date-time",
                        "x-parser-schema-id": "<anonymous-schema-260>"
                      },
                      "version": {
                        "type": "integer",
                        "minimum": 1,
                        "description": "The aggregate version after the change; not part of the dedup key.",
                        "x-parser-schema-id": "<anonymous-schema-261>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-254>"
                  }
                },
                "x-parser-schema-id": "<anonymous-schema-253>"
              }
            ],
            "x-parser-schema-id": "PackageMissedLoadEvent"
          },
          "examples": [
            {
              "name": "missed",
              "summary": "The 16:00 cutoff passes with pkg-2055 still staged.",
              "payload": {
                "specversion": "1.0",
                "id": "3f1d2c3b-4a5e-4b7c-8d9e-0a1b2c3d4e0b",
                "source": "/warehouse/outbound-shipping",
                "type": "com.warehouse.wms.outbound-shipping.shippingpackage.PackageMissedLoad",
                "subject": "pkg-2055",
                "time": "2026-11-06T16:00:00Z",
                "datacontenttype": "application/json",
                "dataschema": "urn:warehouse:outbound-shipping:events:PackageMissedLoad:v1",
                "data": {
                  "package_id": "pkg-2055",
                  "load_id": "load-7f3a",
                  "site_id": "SITE-1",
                  "source_order_id": "order-88423",
                  "cutoff": "2026-11-06T16:00:00Z",
                  "detected_at": "2026-11-06T16:00:00Z",
                  "version": 2
                }
              }
            }
          ]
        }
      }
    }
  },
  "components": {
    "messages": {
      "ExceptionOpened": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0]",
      "ExceptionTriaged": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[1]",
      "ExceptionAssigned": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[2]",
      "ExceptionEscalated": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[3]",
      "ExceptionResolved": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[4]",
      "ExceptionAutoResolved": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[5]",
      "ExceptionPolicyDeclared": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[6]",
      "TaskCPTMissed": "$ref:$.channels.warehouse.fulfillment.events.publish.message.oneOf[0]",
      "PackageDiverted": "$ref:$.channels.warehouse.fulfillment.events.publish.message.oneOf[1]",
      "WeightDiscrepancyDetected": "$ref:$.channels.warehouse.fulfillment.events.publish.message.oneOf[2]",
      "BacklogThresholdBreached": "$ref:$.channels.warehouse.work-planning.events.publish.message",
      "AcknowledgementDeadlineAtRisk": "$ref:$.channels.warehouse.network-fulfillment.events.publish.message.oneOf[0]",
      "OrphanedHoldCancelled": "$ref:$.channels.warehouse.network-fulfillment.events.publish.message.oneOf[1]",
      "OrderRepromised": "$ref:$.channels.warehouse.order-management.events.publish.message",
      "UnexpectedReturnReceived": "$ref:$.channels.warehouse.returns-processing.events.publish.message",
      "CartonDiscrepancyRaised": "$ref:$.channels.warehouse.inbound-receiving.events.publish.message",
      "VisitRejected": "$ref:$.channels.warehouse.yard-management.events.publish.message.oneOf[0]",
      "SealExceptionRaised": "$ref:$.channels.warehouse.yard-management.events.publish.message.oneOf[1]",
      "TrailerDwellExceeded": "$ref:$.channels.warehouse.yard-management.events.publish.message.oneOf[2]",
      "YardCheckClosed": "$ref:$.channels.warehouse.yard-management.events.publish.message.oneOf[3]",
      "DockAppointmentNoShow": "$ref:$.channels.warehouse.dock-scheduling.events.publish.message",
      "ContainerSentToClarification": "$ref:$.channels.warehouse.material-flow-control.events.publish.message.oneOf[0]",
      "TransportFailed": "$ref:$.channels.warehouse.material-flow-control.events.publish.message.oneOf[1]",
      "PackageMissedLoad": "$ref:$.channels.warehouse.outbound-shipping.events.publish.message",
      "DiscrepancyDetected": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[0]",
      "StagedHoldShortfall": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[2]",
      "StoragePositionBlocked": "$ref:$.channels.warehouse.asrs-control.events.publish.message.oneOf[0]",
      "StoragePositionUnblocked": "$ref:$.channels.warehouse.asrs-control.events.publish.message.oneOf[1]",
      "ItemUnlocated": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[1]",
      "StockHeld": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[3]",
      "StockReleased": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[4]",
      "StockDispositioned": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[5]",
      "ExceptionOpenedAnalytics": "$ref:$.channels.warehouse.exception-management.analytics.subscribe.message.oneOf[0]",
      "ExceptionTriagedAnalytics": "$ref:$.channels.warehouse.exception-management.analytics.subscribe.message.oneOf[1]",
      "ExceptionAssignedAnalytics": "$ref:$.channels.warehouse.exception-management.analytics.subscribe.message.oneOf[2]",
      "ExceptionEscalatedAnalytics": "$ref:$.channels.warehouse.exception-management.analytics.subscribe.message.oneOf[3]",
      "ExceptionResolvedAnalytics": "$ref:$.channels.warehouse.exception-management.analytics.subscribe.message.oneOf[4]",
      "ExceptionAutoResolvedAnalytics": "$ref:$.channels.warehouse.exception-management.analytics.subscribe.message.oneOf[5]",
      "ExceptionPolicyDeclaredAnalytics": "$ref:$.channels.warehouse.exception-management.analytics.subscribe.message.oneOf[6]"
    },
    "schemas": {
      "CloudEventEnvelope": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload.allOf[0]",
      "ExceptionOpenedEvent": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[0].payload",
      "ExceptionTriagedEvent": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[1].payload",
      "ExceptionAssignedEvent": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[2].payload",
      "ExceptionEscalatedEvent": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[3].payload",
      "ExceptionResolvedEvent": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[4].payload",
      "ExceptionAutoResolvedEvent": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[5].payload",
      "ExceptionPolicyDeclaredEvent": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[6].payload",
      "AutoResolveRule": "$ref:$.channels.warehouse.exception-management.events.subscribe.message.oneOf[6].payload.allOf[1].properties.data.properties.auto_resolve.allOf[0]",
      "TaskCPTMissedEvent": "$ref:$.channels.warehouse.fulfillment.events.publish.message.oneOf[0].payload",
      "PackageDivertedEvent": "$ref:$.channels.warehouse.fulfillment.events.publish.message.oneOf[1].payload",
      "WeightDiscrepancyDetectedEvent": "$ref:$.channels.warehouse.fulfillment.events.publish.message.oneOf[2].payload",
      "BacklogThresholdBreachedEvent": "$ref:$.channels.warehouse.work-planning.events.publish.message.payload",
      "AcknowledgementDeadlineAtRiskEvent": "$ref:$.channels.warehouse.network-fulfillment.events.publish.message.oneOf[0].payload",
      "OrphanedHoldCancelledEvent": "$ref:$.channels.warehouse.network-fulfillment.events.publish.message.oneOf[1].payload",
      "OrderRepromisedEvent": "$ref:$.channels.warehouse.order-management.events.publish.message.payload",
      "UnexpectedReturnReceivedEvent": "$ref:$.channels.warehouse.returns-processing.events.publish.message.payload",
      "CartonDiscrepancyRaisedEvent": "$ref:$.channels.warehouse.inbound-receiving.events.publish.message.payload",
      "VisitRejectedEvent": "$ref:$.channels.warehouse.yard-management.events.publish.message.oneOf[0].payload",
      "SealExceptionRaisedEvent": "$ref:$.channels.warehouse.yard-management.events.publish.message.oneOf[1].payload",
      "TrailerDwellExceededEvent": "$ref:$.channels.warehouse.yard-management.events.publish.message.oneOf[2].payload",
      "YardCheckClosedEvent": "$ref:$.channels.warehouse.yard-management.events.publish.message.oneOf[3].payload",
      "DockAppointmentNoShowEvent": "$ref:$.channels.warehouse.dock-scheduling.events.publish.message.payload",
      "ContainerSentToClarificationEvent": "$ref:$.channels.warehouse.material-flow-control.events.publish.message.oneOf[0].payload",
      "TransportFailedEvent": "$ref:$.channels.warehouse.material-flow-control.events.publish.message.oneOf[1].payload",
      "PackageMissedLoadEvent": "$ref:$.channels.warehouse.outbound-shipping.events.publish.message.payload",
      "DiscrepancyDetectedEvent": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[0].payload",
      "ItemUnlocatedEvent": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[1].payload",
      "StoragePositionBlockedEvent": "$ref:$.channels.warehouse.asrs-control.events.publish.message.oneOf[0].payload",
      "StoragePositionUnblockedEvent": "$ref:$.channels.warehouse.asrs-control.events.publish.message.oneOf[1].payload",
      "StagedHoldShortfallEvent": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[2].payload",
      "StockHeldEvent": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[3].payload",
      "StockReleasedEvent": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[4].payload",
      "StockDispositionedEvent": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[5].payload"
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
  