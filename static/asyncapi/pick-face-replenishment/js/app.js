
    const schema = {
  "asyncapi": "2.6.0",
  "info": {
    "title": "pick-face-replenishment Domain Events",
    "version": "1.0.0",
    "contact": {
      "name": "pick-face-replenishment maintainers",
      "url": "https://github.com/IQVO/pick-face-replenishment",
      "email": "pick-face-replenishment@iqvo.example.com"
    },
    "license": {
      "name": "UNLICENSED"
    },
    "description": "Event catalog for the **pick-face-replenishment** bounded context (WMS\nsubdomain): min/max replenishment of forward pick faces from reserve bins\n(ADR 0001, ADR 0002).\n\n**Published.** The `ReplenishmentRequest` aggregate raises four events,\npublished to `warehouse.pick-face-replenishment.events` through a\n**transactional outbox**: the request row and its already-encoded events are\nwritten in ONE database transaction and a relay drains them to Kafka\n(at-least-once; the CloudEvents `id` is stored with the outbox row, so a retry\nrepublishes the same `id`). `ReplenishmentRequested` is what wes-work-planning\nturns into `REPLENISH` work; `ReplenishmentCompleted` and\n`ReplenishmentCancelled` close the request.\n`ReplenishmentPriorityRaised` (ADR 0019, integration topic only, published\nonly with `REPLENISHMENT_ESCALATION=on`) raises an open request to `URGENT`.\nThe other three types are mirrored\non `warehouse.pick-face-replenishment.analytics` (dataschema\n`urn:warehouse:pick-face-replenishment:analytics:<EventName>:v1`), together\nwith `ReplenishmentPolicyDeclared`, which is analytics-only.\n\n**Consumed (ADR 0003).** `BinStockLevelChanged` (producer change P1, built in\ninventory-storage) and `StockRelocated` from inventory-storage, `SlotPlanApproved` from\nslotting-optimization, and `ZoneRegistered`, `LocationSlotRegistered` and\n`LocationSlotDecommissioned` from facility-layout. Each feeds a durable local\ncopy or closes a request (modes `INVENTORY_MODE`, `SLOTTING_MODE`,\n`LAYOUT_MODE`, `PACK_LEVEL_MODE`: default and only accepted value `kafka`,\n`permissive` is rejected at boot; consumer groups are required, from\n`INVENTORY_CONSUMER_GROUP`, `SLOTTING_CONSUMER_GROUP`,\n`LAYOUT_CONSUMER_GROUP`, `PACK_LEVEL_CONSUMER_GROUP`). A message that fails\ndeterministically, or after the bounded retries, is published to\n`<topic>.dlq` with `x-dlq-*` headers. `ProductPackLevelDeclared` and\n`ProductPackLevelRetired` from product-master are consumed as well. The consumed messages below are the producers' own\ncontracts, decoded independently here and never imported.\n\n**Envelope (mandatory).** CloudEvents 1.0, structured content mode, Kafka\nheader `content-type: application/cloudevents+json; charset=UTF-8`.\nOptional W3C trace-context headers (`traceparent`, and `tracestate` /\n`baggage` when present) carry the trace of the request that wrote the outbox\nrow; consumers may extract them, and must not require them.\n`specversion`, `id`, `source` (`/warehouse/pick-face-replenishment`), `type`,\n`subject` (the request id; `<site_id>/<sku>` for the policy event), `time`,\n`datacontenttype` (`application/json`) and `dataschema`\n(`urn:warehouse:pick-face-replenishment:<events|analytics>:<EventName>:v1`)\nare all required. Kafka key = the subject. Type =\n`com.warehouse.wms.pick-face-replenishment.<entity>.<EventName>`. A breaking\npayload change is a new `.v2` type, never a mutation.\n"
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
      "name": "pick-face-replenishment",
      "description": "The pick-face-replenishment bounded context (WMS subdomain)."
    },
    {
      "name": "replenishment",
      "description": "Events raised by the ReplenishmentRequest aggregate."
    },
    {
      "name": "policy",
      "description": "Events raised by the ReplenishmentPolicy aggregate."
    },
    {
      "name": "analytics",
      "description": "This service's own analytics stream and read side (ADR 0008)."
    },
    {
      "name": "consumed",
      "description": "Events produced by sibling contexts that this service consumes (ADR 0003)."
    }
  ],
  "channels": {
    "warehouse.pick-face-replenishment.events": {
      "description": "This service's integration topic. Written by the outbox relay; key = request\nid; every message carries the CloudEvents content-type header (plus the\noptional W3C `traceparent` of the writing request). Dispatch on the full\n`type`, ignore unknown types, dedupe on `id`.\n",
      "subscribe": {
        "operationId": "receiveReplenishmentEvents",
        "summary": "Receive ReplenishmentRequest events.",
        "description": "Subscribe to replenishment requests and their outcome. Route on the full\n`type` (`com.warehouse.wms.pick-face-replenishment.replenishment.<EventName>`).\n`ReplenishmentRequested` is the only one that asks the floor to do\nsomething; `ReplenishmentPriorityRaised` raises the urgency of an open\none; the other two are the request's final states.\n",
        "tags": [
          {
            "name": "replenishment"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "ReplenishmentRequested",
              "title": "Replenishment requested",
              "summary": "A forward pick face needs stock; move `quantity` units of the SKU from `source_bin` to `forward_bin`.",
              "description": "`type` = `com.warehouse.wms.pick-face-replenishment.replenishment.ReplenishmentRequested`;\nsubject and key = the request id. `priority` is `URGENT` when the pick face\nhad nothing available (`on_hand - reserved <= 0`) at detection, else\n`NORMAL`. `policy_min` and `policy_max` are the policy values the request\nwas sized with.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "replenishment"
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
                        "description": "The aggregate instance id (the request id for request events).",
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
                          "request_id",
                          "site_id",
                          "sku",
                          "forward_bin",
                          "source_bin",
                          "quantity",
                          "priority",
                          "policy_min",
                          "policy_max",
                          "requested_at"
                        ],
                        "properties": {
                          "request_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-11>"
                          },
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-12>"
                          },
                          "sku": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-13>"
                          },
                          "forward_bin": {
                            "type": "string",
                            "description": "The pick face to fill.",
                            "x-parser-schema-id": "<anonymous-schema-14>"
                          },
                          "source_bin": {
                            "type": "string",
                            "description": "The reserve bin the stock comes from.",
                            "x-parser-schema-id": "<anonymous-schema-15>"
                          },
                          "quantity": {
                            "type": "integer",
                            "minimum": 1,
                            "x-parser-schema-id": "<anonymous-schema-16>"
                          },
                          "priority": {
                            "type": "string",
                            "enum": [
                              "NORMAL",
                              "URGENT"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-17>"
                          },
                          "policy_min": {
                            "type": "integer",
                            "minimum": 0,
                            "x-parser-schema-id": "<anonymous-schema-18>"
                          },
                          "policy_max": {
                            "type": "integer",
                            "minimum": 1,
                            "x-parser-schema-id": "<anonymous-schema-19>"
                          },
                          "requested_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-20>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-10>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-9>"
                  }
                ],
                "x-parser-schema-id": "ReplenishmentRequestedEvent"
              },
              "examples": [
                {
                  "name": "requested",
                  "summary": "24 units of SKU-1 from a reserve bin to its forward bin.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "6f1d2c3b-4a5e-4b7c-8d9e-0a1b2c3d4e5f",
                    "source": "/warehouse/pick-face-replenishment",
                    "type": "com.warehouse.wms.pick-face-replenishment.replenishment.ReplenishmentRequested",
                    "subject": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                    "time": "2026-10-17T09:30:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:pick-face-replenishment:events:ReplenishmentRequested:v1",
                    "data": {
                      "request_id": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                      "site_id": "WH1",
                      "sku": "SKU-1",
                      "forward_bin": "WH1-FWD-A01-01-01-A",
                      "source_bin": "WH1-RSV-A07-03-02-B",
                      "quantity": 24,
                      "priority": "NORMAL",
                      "policy_min": 10,
                      "policy_max": 60,
                      "requested_at": "2026-10-17T09:30:00Z"
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "wes-work-planning will consume it to move the pending work unit's cutoff (EP-16 task A2)",
              "name": "ReplenishmentPriorityRaised",
              "title": "Replenishment priority raised",
              "summary": "The pick face of an open request emptied; the request is now URGENT.",
              "description": "`type` = `com.warehouse.wms.pick-face-replenishment.replenishment.ReplenishmentPriorityRaised`;\nsubject and key = the request id, so it follows its\n`ReplenishmentRequested` on the same partition. Published at most once per\nrequest, on the integration topic only, and only with\n`REPLENISHMENT_ESCALATION=on` (ADR 0019).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "replenishment"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "request_id",
                          "site_id",
                          "sku",
                          "priority"
                        ],
                        "properties": {
                          "request_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-23>"
                          },
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-24>"
                          },
                          "sku": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-25>"
                          },
                          "priority": {
                            "type": "string",
                            "enum": [
                              "URGENT"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-26>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-22>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-21>"
                  }
                ],
                "x-parser-schema-id": "ReplenishmentPriorityRaisedEvent"
              },
              "examples": [
                {
                  "name": "priorityRaised",
                  "summary": "The face emptied while its request was still open.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d",
                    "source": "/warehouse/pick-face-replenishment",
                    "type": "com.warehouse.wms.pick-face-replenishment.replenishment.ReplenishmentPriorityRaised",
                    "subject": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                    "time": "2026-10-17T09:45:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:pick-face-replenishment:events:ReplenishmentPriorityRaised:v1",
                    "data": {
                      "request_id": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                      "site_id": "WH1",
                      "sku": "SKU-1",
                      "priority": "URGENT"
                    }
                  }
                }
              ]
            },
            {
              "x-no-consumer-reason": "ledger mirror of inventory-storage's StockRelocated; consumed on demand",
              "name": "ReplenishmentCompleted",
              "title": "Replenishment completed",
              "summary": "The relocation of a request was recorded on the stock ledger.",
              "description": "`type` = `com.warehouse.wms.pick-face-replenishment.replenishment.ReplenishmentCompleted`;\nsubject and key = the request id. `quantity` is what inventory-storage's\n`StockRelocated` moved, which can be less than the requested quantity.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "replenishment"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "request_id",
                          "site_id",
                          "sku",
                          "forward_bin",
                          "source_bin",
                          "quantity",
                          "completed_at"
                        ],
                        "properties": {
                          "request_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-29>"
                          },
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-30>"
                          },
                          "sku": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-31>"
                          },
                          "forward_bin": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-32>"
                          },
                          "source_bin": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-33>"
                          },
                          "quantity": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "What StockRelocated moved.",
                            "x-parser-schema-id": "<anonymous-schema-34>"
                          },
                          "completed_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-35>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-28>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-27>"
                  }
                ],
                "x-parser-schema-id": "ReplenishmentCompletedEvent"
              },
              "examples": [
                {
                  "name": "completed",
                  "summary": "The 24 requested units were moved.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "0b9a8c7d-6e5f-4a3b-9c2d-1e0f9a8b7c6d",
                    "source": "/warehouse/pick-face-replenishment",
                    "type": "com.warehouse.wms.pick-face-replenishment.replenishment.ReplenishmentCompleted",
                    "subject": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                    "time": "2026-10-17T10:05:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:pick-face-replenishment:events:ReplenishmentCompleted:v1",
                    "data": {
                      "request_id": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                      "site_id": "WH1",
                      "sku": "SKU-1",
                      "forward_bin": "WH1-FWD-A01-01-01-A",
                      "source_bin": "WH1-RSV-A07-03-02-B",
                      "quantity": 24,
                      "completed_at": "2026-10-17T10:05:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "ReplenishmentCancelled",
              "title": "Replenishment cancelled",
              "summary": "An open request was cancelled before its relocation was recorded.",
              "description": "`type` = `com.warehouse.wms.pick-face-replenishment.replenishment.ReplenishmentCancelled`;\nsubject and key = the request id. `reason` is `OPERATOR`,\n`ASSIGNMENT_CHANGED` (a newer approved slot plan no longer assigns the SKU\nto the forward bin) or `POLICY_REMOVED`. Consumers cancel work they have\nnot yet released.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "replenishment"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "request_id",
                          "site_id",
                          "sku",
                          "reason",
                          "cancelled_at"
                        ],
                        "properties": {
                          "request_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-38>"
                          },
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-39>"
                          },
                          "sku": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-40>"
                          },
                          "reason": {
                            "type": "string",
                            "enum": [
                              "OPERATOR",
                              "ASSIGNMENT_CHANGED",
                              "POLICY_REMOVED"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-41>"
                          },
                          "cancelled_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-42>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-37>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-36>"
                  }
                ],
                "x-parser-schema-id": "ReplenishmentCancelledEvent"
              },
              "examples": [
                {
                  "name": "cancelled",
                  "summary": "Cancelled because the slot plan moved the SKU to another forward bin.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "4d3c2b1a-0f9e-4d8c-8b7a-6f5e4d3c2b1a",
                    "source": "/warehouse/pick-face-replenishment",
                    "type": "com.warehouse.wms.pick-face-replenishment.replenishment.ReplenishmentCancelled",
                    "subject": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                    "time": "2026-10-17T09:50:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:pick-face-replenishment:events:ReplenishmentCancelled:v1",
                    "data": {
                      "request_id": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                      "site_id": "WH1",
                      "sku": "SKU-1",
                      "reason": "ASSIGNMENT_CHANGED",
                      "cancelled_at": "2026-10-17T09:50:00Z"
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.pick-face-replenishment.analytics": {
      "description": "This service's own analytics stream (ADR 0008), written by the SAME\ntransactional outbox as the integration topic: every request event\nexcept `ReplenishmentPriorityRaised` (ADR 0019) appears here too, under the SAME CloudEvents id and `type`, with only the\n`dataschema` stream segment different\n(urn:warehouse:pick-face-replenishment:analytics:<EventName>:v1), plus the\nanalytics-only `ReplenishmentPolicyDeclared` (key and subject\n`<site_id>/<sku>`). It is NOT an integration contract: the only consumer\nis this service's cmd/pfr-projector (fixed group from\n`ANALYTICS_CONSUMER_GROUP`), which folds the events into the analytical\ndatabase; its deterministic poison goes to\nwarehouse.pick-face-replenishment.analytics.dlq. Other contexts keep\nreading warehouse.pick-face-replenishment.events.\n",
      "subscribe": {
        "operationId": "receiveReplenishmentAnalytics",
        "summary": "Receive the analytics twin of every request event and the policy declaration.",
        "description": "Request payloads are byte-for-byte the integration payloads (ADR 0008\nsection 2); only the dataschema names the analytics stream.\n`ReplenishmentPolicyDeclared` is raised each time a policy is declared\nor changed, with the new version. Removing a policy raises no event of\nits own; its open requests are cancelled with reason `POLICY_REMOVED`.\n",
        "tags": [
          {
            "name": "analytics"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "ReplenishmentRequested",
              "title": "Replenishment requested (analytics twin)",
              "summary": "The analytics-stream twin of ReplenishmentRequested (ADR 0008).",
              "description": "Same `type`, `id`, `subject`, key and payload as the integration message; `dataschema` = `urn:warehouse:pick-face-replenishment:analytics:ReplenishmentRequested:v1`. Consumed only by cmd/pfr-projector.",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload",
              "examples": [
                {
                  "name": "requested",
                  "summary": "The analytics twin of the requested example above.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "6f1d2c3b-4a5e-4b7c-8d9e-0a1b2c3d4e5f",
                    "source": "/warehouse/pick-face-replenishment",
                    "type": "com.warehouse.wms.pick-face-replenishment.replenishment.ReplenishmentRequested",
                    "subject": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                    "time": "2026-10-17T09:30:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:pick-face-replenishment:analytics:ReplenishmentRequested:v1",
                    "data": {
                      "request_id": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                      "site_id": "WH1",
                      "sku": "SKU-1",
                      "forward_bin": "WH1-FWD-A01-01-01-A",
                      "source_bin": "WH1-RSV-A07-03-02-B",
                      "quantity": 24,
                      "priority": "NORMAL",
                      "policy_min": 10,
                      "policy_max": 60,
                      "requested_at": "2026-10-17T09:30:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "ReplenishmentCompleted",
              "title": "Replenishment completed (analytics twin)",
              "summary": "The analytics-stream twin of ReplenishmentCompleted (ADR 0008).",
              "description": "Same `type`, `id`, `subject`, key and payload as the integration message; `dataschema` = `urn:warehouse:pick-face-replenishment:analytics:ReplenishmentCompleted:v1`. Consumed only by cmd/pfr-projector.",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[2].payload",
              "examples": [
                {
                  "name": "completed",
                  "summary": "The analytics twin of the completed example above.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "0b9a8c7d-6e5f-4a3b-9c2d-1e0f9a8b7c6d",
                    "source": "/warehouse/pick-face-replenishment",
                    "type": "com.warehouse.wms.pick-face-replenishment.replenishment.ReplenishmentCompleted",
                    "subject": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                    "time": "2026-10-17T10:05:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:pick-face-replenishment:analytics:ReplenishmentCompleted:v1",
                    "data": {
                      "request_id": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                      "site_id": "WH1",
                      "sku": "SKU-1",
                      "forward_bin": "WH1-FWD-A01-01-01-A",
                      "source_bin": "WH1-RSV-A07-03-02-B",
                      "quantity": 24,
                      "completed_at": "2026-10-17T10:05:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "ReplenishmentCancelled",
              "title": "Replenishment cancelled (analytics twin)",
              "summary": "The analytics-stream twin of ReplenishmentCancelled (ADR 0008).",
              "description": "Same `type`, `id`, `subject`, key and payload as the integration message; `dataschema` = `urn:warehouse:pick-face-replenishment:analytics:ReplenishmentCancelled:v1`. Consumed only by cmd/pfr-projector.",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "analytics"
                }
              ],
              "payload": "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[3].payload",
              "examples": [
                {
                  "name": "cancelled",
                  "summary": "The analytics twin of the cancelled example above.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "4d3c2b1a-0f9e-4d8c-8b7a-6f5e4d3c2b1a",
                    "source": "/warehouse/pick-face-replenishment",
                    "type": "com.warehouse.wms.pick-face-replenishment.replenishment.ReplenishmentCancelled",
                    "subject": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                    "time": "2026-10-17T09:50:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:pick-face-replenishment:analytics:ReplenishmentCancelled:v1",
                    "data": {
                      "request_id": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                      "site_id": "WH1",
                      "sku": "SKU-1",
                      "reason": "ASSIGNMENT_CHANGED",
                      "cancelled_at": "2026-10-17T09:50:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "ReplenishmentPolicyDeclared",
              "title": "Replenishment policy declared",
              "summary": "A min/max policy was declared or changed (analytics only).",
              "description": "`type` = `com.warehouse.wms.pick-face-replenishment.policy.ReplenishmentPolicyDeclared`;\nsubject and key = `<site_id>/<sku>`. Analytics topic only.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "policy"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "site_id",
                          "sku",
                          "min_qty",
                          "max_qty",
                          "multiple",
                          "version",
                          "declared_at"
                        ],
                        "properties": {
                          "site_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-45>"
                          },
                          "sku": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-46>"
                          },
                          "min_qty": {
                            "type": "integer",
                            "minimum": 0,
                            "x-parser-schema-id": "<anonymous-schema-47>"
                          },
                          "max_qty": {
                            "type": "integer",
                            "minimum": 1,
                            "x-parser-schema-id": "<anonymous-schema-48>"
                          },
                          "multiple": {
                            "type": "integer",
                            "minimum": 1,
                            "x-parser-schema-id": "<anonymous-schema-49>"
                          },
                          "multiple_source": {
                            "type": "string",
                            "enum": [
                              "DECLARED",
                              "PACK_DERIVED"
                            ],
                            "description": "Optional; absent on facts that do not say.",
                            "x-parser-schema-id": "<anonymous-schema-50>"
                          },
                          "kind": {
                            "type": "string",
                            "enum": [
                              "MIN_MAX",
                              "DEMAND_COVER"
                            ],
                            "description": "The policy's rule (ADR 0015). Optional; absent on a MIN_MAX declaration, whose payload is byte-identical to before ADR 0015.",
                            "x-parser-schema-id": "<anonymous-schema-51>"
                          },
                          "target_days_of_cover": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "DEMAND_COVER parameter (ADR 0015): days of forward cover to hold at the pick face. Present only when kind is DEMAND_COVER; default 3.",
                            "x-parser-schema-id": "<anonymous-schema-52>"
                          },
                          "demand_window_days": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "DEMAND_COVER parameter (ADR 0015): trailing window the demand rate is derived over. Present only when kind is DEMAND_COVER; default 7.",
                            "x-parser-schema-id": "<anonymous-schema-53>"
                          },
                          "version": {
                            "type": "integer",
                            "minimum": 1,
                            "x-parser-schema-id": "<anonymous-schema-54>"
                          },
                          "declared_at": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-55>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-44>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-43>"
                  }
                ],
                "x-parser-schema-id": "ReplenishmentPolicyDeclaredEvent"
              },
              "examples": [
                {
                  "name": "declared",
                  "summary": "SKU-1 at WH1 declared 10 to 60 in multiples of 6.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "2b1a0f9e-8d7c-4b6a-a594-837261504f3e",
                    "source": "/warehouse/pick-face-replenishment",
                    "type": "com.warehouse.wms.pick-face-replenishment.policy.ReplenishmentPolicyDeclared",
                    "subject": "WH1/SKU-1",
                    "time": "2026-10-17T09:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:pick-face-replenishment:analytics:ReplenishmentPolicyDeclared:v1",
                    "data": {
                      "site_id": "WH1",
                      "sku": "SKU-1",
                      "min_qty": 10,
                      "max_qty": 60,
                      "multiple": 6,
                      "version": 1,
                      "declared_at": "2026-10-17T09:00:00Z"
                    }
                  }
                },
                {
                  "name": "declaredDemandCover",
                  "summary": "SKU-2 at WH1 declared a DEMAND_COVER policy of 3 days of cover over a 7-day window (ADR 0015).",
                  "payload": {
                    "specversion": "1.0",
                    "id": "4c2b1a0f-8d7c-4b6a-a594-837261504f3e",
                    "source": "/warehouse/pick-face-replenishment",
                    "type": "com.warehouse.wms.pick-face-replenishment.policy.ReplenishmentPolicyDeclared",
                    "subject": "WH1/SKU-2",
                    "time": "2026-11-28T09:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:pick-face-replenishment:analytics:ReplenishmentPolicyDeclared:v1",
                    "data": {
                      "site_id": "WH1",
                      "sku": "SKU-2",
                      "min_qty": 0,
                      "max_qty": 1,
                      "multiple": 1,
                      "kind": "DEMAND_COVER",
                      "target_days_of_cover": 3,
                      "demand_window_days": 7,
                      "version": 1,
                      "declared_at": "2026-11-28T09:00:00Z"
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.product-master.events": {
      "description": "product-master's integration topic. Consumed for `ProductPackLevelDeclared`\nand `ProductPackLevelRetired` (packaging view: the eaches factor per pack\nlevel that min/max and request quantities are converted with), consumer\ngroup from env `PACK_LEVEL_CONSUMER_GROUP` (when `PACK_LEVEL_MODE=kafka`).\n",
      "publish": {
        "operationId": "applyProductMasterPackLevel",
        "summary": "Apply product-master pack-level facts to the local packaging copy.",
        "description": "Upserts the packaging view in one transaction with the CloudEvents `id`\nclaim; unknown types on the topic are skipped.\n",
        "message": {
          "oneOf": [
            {
              "name": "ProductPackLevelDeclared",
              "title": "product-master ProductPackLevelDeclared (consumed)",
              "summary": "A pack level (EACH, INNER, CASE or PALLET) of a SKU was declared, or one of its mutable attributes changed.",
              "description": "`type` = `com.warehouse.wms.product-master.product.ProductPackLevelDeclared`,\nsource `/warehouse/product-master`, dataschema\n`urn:warehouse:product-master:events:ProductPackLevelDeclared:v1`; subject and\nkey = the SKU. Produced by product-master; consumed into the local\npackaging view (pack level -> eaches factor for case-level scans).\nThe keys are snake_case, exactly as product-master's encoder writes them\n(`units_per_pack`, `effective_from`, `effective_to`).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "sku",
                          "level",
                          "gtin",
                          "units_per_pack",
                          "effective_from",
                          "version"
                        ],
                        "properties": {
                          "sku": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-58>"
                          },
                          "level": {
                            "type": "string",
                            "enum": [
                              "EACH",
                              "INNER",
                              "CASE",
                              "PALLET"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-59>"
                          },
                          "gtin": {
                            "type": "string",
                            "pattern": "^[0-9]{14}$",
                            "x-parser-schema-id": "<anonymous-schema-60>"
                          },
                          "child_gtin": {
                            "type": "string",
                            "pattern": "^[0-9]{14}$",
                            "x-parser-schema-id": "<anonymous-schema-61>"
                          },
                          "qty_of_child": {
                            "type": "integer",
                            "minimum": 2,
                            "maximum": 1000000,
                            "description": "Absent for EACH.",
                            "x-parser-schema-id": "<anonymous-schema-62>"
                          },
                          "units_per_pack": {
                            "type": "integer",
                            "minimum": 1,
                            "maximum": 1000000,
                            "description": "Direct factor to eaches; 1 for EACH.",
                            "x-parser-schema-id": "<anonymous-schema-63>"
                          },
                          "is_orderable": {
                            "type": "boolean",
                            "x-parser-schema-id": "<anonymous-schema-64>"
                          },
                          "is_despatch_unit": {
                            "type": "boolean",
                            "x-parser-schema-id": "<anonymous-schema-65>"
                          },
                          "effective_from": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-66>"
                          },
                          "version": {
                            "type": "integer",
                            "minimum": 1,
                            "x-parser-schema-id": "<anonymous-schema-67>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-57>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-56>"
                  }
                ],
                "x-parser-schema-id": "ProductPackLevelDeclaredEvent"
              }
            },
            {
              "name": "ProductPackLevelRetired",
              "title": "product-master ProductPackLevelRetired (consumed)",
              "summary": "A pack level of a SKU was retired.",
              "description": "`type` = `com.warehouse.wms.product-master.product.ProductPackLevelRetired`,\nsource `/warehouse/product-master`, dataschema\n`urn:warehouse:product-master:events:ProductPackLevelRetired:v1`; subject and\nkey = the SKU. Produced by product-master; consumed into the local\npackaging view (retired levels are no longer valid scan targets).\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "sku",
                          "level",
                          "gtin",
                          "effective_to",
                          "version"
                        ],
                        "properties": {
                          "sku": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-70>"
                          },
                          "level": {
                            "type": "string",
                            "enum": [
                              "EACH",
                              "INNER",
                              "CASE",
                              "PALLET"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-71>"
                          },
                          "gtin": {
                            "type": "string",
                            "pattern": "^[0-9]{14}$",
                            "x-parser-schema-id": "<anonymous-schema-72>"
                          },
                          "effective_to": {
                            "type": "string",
                            "format": "date-time",
                            "x-parser-schema-id": "<anonymous-schema-73>"
                          },
                          "reason": {
                            "type": "string",
                            "minLength": 1,
                            "maxLength": 200,
                            "description": "Sent by the producer; this consumer does not read it.",
                            "x-parser-schema-id": "<anonymous-schema-74>"
                          },
                          "version": {
                            "type": "integer",
                            "minimum": 1,
                            "x-parser-schema-id": "<anonymous-schema-75>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-69>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-68>"
                  }
                ],
                "x-parser-schema-id": "ProductPackLevelRetiredEvent"
              }
            }
          ]
        }
      }
    },
    "warehouse.inventory.events": {
      "description": "inventory-storage's integration topic. This service consumes\n`BinStockLevelChanged` (key `<bin>:<sku>`, so one bin-and-SKU stream is\ntotally ordered) and `StockRelocated` (key `relocation_id`) under a stable\nconsumer group read from env `INVENTORY_CONSUMER_GROUP` when\n`INVENTORY_MODE=kafka`. Every other type on the topic is ignored.\n",
      "publish": {
        "operationId": "consumeInventoryStorageEvents",
        "summary": "Consume bin stock levels and relocations.",
        "description": "`BinStockLevelChanged` feeds the `bin_stock_levels` copy: the levels are\nABSOLUTE and a message is applied only when its `version` is greater than\nthe stored one for the bin and SKU. `StockRelocated` completes a request\nonly when `reason` is `REPLENISHMENT`, `source_ref` is a request id of\nthis service and the SKU and bins match; every other relocation is\nignored. The CloudEvents `id` claim and the effect commit in one\ntransaction; the offset is committed afterwards (ADR 0003).\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "BinStockLevelChanged",
              "title": "BinStockLevelChanged (consumed, inventory-storage)",
              "summary": "The absolute on-hand and reserved level of one SKU in one bin changed.",
              "description": "Producer change P1 is built: inventory-storage publishes this type (its\nADR 0040). The contract was pinned here consumer-first.\n`type` = `com.warehouse.wms.inventory-storage.stock.BinStockLevelChanged`,\nsource `/warehouse/inventory-storage`, dataschema\n`urn:warehouse:inventory-storage:events:BinStockLevelChanged:v1`. Subject\nand Kafka key = `<bin>:<sku>`. `on_hand` and `reserved` are ABSOLUTE\nlevels after the change, not deltas; `reserved` is the units of this bin\nbound by active reservations. Keep the highest `version` per bin and SKU\nand ignore lower ones. The consumer reads only `site_code`, `bin`, `sku`,\n`on_hand`, `reserved` and `version`; `reason` is not read.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "site_code",
                          "bin",
                          "sku",
                          "on_hand",
                          "reserved",
                          "version"
                        ],
                        "properties": {
                          "site_code": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-78>"
                          },
                          "bin": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-79>"
                          },
                          "sku": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-80>"
                          },
                          "on_hand": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Absolute units in the bin after the change.",
                            "x-parser-schema-id": "<anonymous-schema-81>"
                          },
                          "reserved": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Units of this bin bound by active reservations.",
                            "x-parser-schema-id": "<anonymous-schema-82>"
                          },
                          "version": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "Per-(bin",
                            "sku) monotonically increasing; keep the highest.": null,
                            "x-parser-schema-id": "<anonymous-schema-83>"
                          },
                          "reason": {
                            "type": "string",
                            "description": "Sent by the producer; this consumer does not read it.",
                            "x-parser-schema-id": "<anonymous-schema-84>"
                          },
                          "occurred_at": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Sent by the producer; this consumer does not read it.",
                            "x-parser-schema-id": "<anonymous-schema-85>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-77>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-76>"
                  }
                ],
                "x-parser-schema-id": "BinStockLevelChangedEvent"
              },
              "examples": [
                {
                  "name": "afterPick",
                  "summary": "A pick left 5 on hand, 3 reserved, in a forward bin.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d",
                    "source": "/warehouse/inventory-storage",
                    "type": "com.warehouse.wms.inventory-storage.stock.BinStockLevelChanged",
                    "subject": "WH1-FWD-A01-01-01-A:SKU-1",
                    "time": "2026-10-17T09:29:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:inventory-storage:events:BinStockLevelChanged:v1",
                    "data": {
                      "site_code": "WH1",
                      "bin": "WH1-FWD-A01-01-01-A",
                      "sku": "SKU-1",
                      "on_hand": 5,
                      "reserved": 3,
                      "version": 17,
                      "reason": "PICK",
                      "occurred_at": "2026-10-17T09:29:00Z"
                    }
                  }
                }
              ]
            },
            {
              "name": "StockRelocated",
              "title": "StockRelocated (consumed, inventory-storage)",
              "summary": "A quantity of one SKU moved from one bin to another bin of the same site.",
              "description": "`type` = `com.warehouse.wms.inventory-storage.stock.StockRelocated`,\ndataschema `urn:warehouse:inventory-storage:events:StockRelocated:v1`.\nSubject and Kafka key = `relocation_id`. Restated from inventory-storage's\ncontract (its ADR 0039), never imported. Act only when `reason` is\n`REPLENISHMENT`, a value inventory-storage added with producer change P4\n(its ADR 0041; it also publishes `SLOTTING`, `CONSOLIDATION` and `MANUAL`);\nignore every other reason.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "relocation_id",
                          "site_code",
                          "sku",
                          "from_bin",
                          "to_bin",
                          "quantity",
                          "reason",
                          "source_ref"
                        ],
                        "properties": {
                          "relocation_id": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-88>"
                          },
                          "site_code": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-89>"
                          },
                          "sku": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-90>"
                          },
                          "from_bin": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-91>"
                          },
                          "to_bin": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-92>"
                          },
                          "quantity": {
                            "type": "integer",
                            "minimum": 1,
                            "x-parser-schema-id": "<anonymous-schema-93>"
                          },
                          "reason": {
                            "type": "string",
                            "description": "Act only on REPLENISHMENT; SLOTTING, CONSOLIDATION, MANUAL and any other value are ignored.",
                            "x-parser-schema-id": "<anonymous-schema-94>"
                          },
                          "source_ref": {
                            "type": "string",
                            "maxLength": 200,
                            "description": "The request id on a replenishment; \"\" or another reference otherwise.",
                            "x-parser-schema-id": "<anonymous-schema-95>"
                          },
                          "occurred_at": {
                            "type": "string",
                            "format": "date-time",
                            "description": "Sent by the producer; this consumer does not read it.",
                            "x-parser-schema-id": "<anonymous-schema-96>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-87>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-86>"
                  }
                ],
                "x-parser-schema-id": "StockRelocatedEvent"
              },
              "examples": [
                {
                  "name": "replenishmentFromATask",
                  "summary": "24 units of SKU-1 moved from a reserve bin to its forward bin for request repl-3b0e8d2a.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "3c9e1a52-7b4d-4e18-a6f2-5d0b8c7e9f21",
                    "source": "/warehouse/inventory-storage",
                    "type": "com.warehouse.wms.inventory-storage.stock.StockRelocated",
                    "subject": "rel-77",
                    "time": "2026-10-17T10:05:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:inventory-storage:events:StockRelocated:v1",
                    "data": {
                      "relocation_id": "rel-77",
                      "site_code": "WH1",
                      "sku": "SKU-1",
                      "from_bin": "WH1-RSV-A07-03-02-B",
                      "to_bin": "WH1-FWD-A01-01-01-A",
                      "quantity": 24,
                      "reason": "REPLENISHMENT",
                      "source_ref": "repl-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                      "occurred_at": "2026-10-17T10:05:00Z"
                    }
                  }
                }
              ]
            }
          ]
        }
      }
    },
    "warehouse.slotting-optimization.events": {
      "description": "slotting-optimization's integration topic. This service consumes ONLY\n`SlotPlanApproved` (key and subject = the plan id) under a stable consumer\ngroup read from env `SLOTTING_CONSUMER_GROUP` when `SLOTTING_MODE=kafka`.\nEvery other type is ignored.\n",
      "publish": {
        "operationId": "consumeSlottingOptimizationEvents",
        "summary": "Consume the approved forward-slot map.",
        "description": "`assignments` is the FULL forward map of the site: replace the site's\n`forward_assignments` copy wholesale from it. A request whose forward bin\nno longer holds its SKU in the new map is cancelled with reason\n`ASSIGNMENT_CHANGED`. The CloudEvents `id` claim and the effect commit in\none transaction.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "name": "SlotPlanApproved",
          "title": "SlotPlanApproved (consumed, slotting-optimization)",
          "summary": "A slot plan was approved; it is now the site's forward-slot map.",
          "description": "`type` = `com.warehouse.wms.slotting-optimization.slotplan.SlotPlanApproved`,\nsource `/warehouse/slotting-optimization`, dataschema\n`urn:warehouse:slotting-optimization:events:SlotPlanApproved:v1`. Subject and\nKafka key = the plan id. `assignments` is the FULL map of the plan.\n",
          "contentType": "application/cloudevents+json",
          "tags": [
            {
              "name": "consumed"
            }
          ],
          "payload": {
            "allOf": [
              "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload.allOf[0]",
              {
                "type": "object",
                "properties": {
                  "data": {
                    "type": "object",
                    "required": [
                      "plan_id",
                      "site_id",
                      "approved_at",
                      "assignments"
                    ],
                    "properties": {
                      "plan_id": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-99>"
                      },
                      "site_id": {
                        "type": "string",
                        "x-parser-schema-id": "<anonymous-schema-100>"
                      },
                      "approved_at": {
                        "type": "string",
                        "format": "date-time",
                        "x-parser-schema-id": "<anonymous-schema-101>"
                      },
                      "supersedes_plan_id": {
                        "type": "string",
                        "description": "Sent by the producer; this consumer does not read it.",
                        "x-parser-schema-id": "<anonymous-schema-102>"
                      },
                      "assignments": {
                        "type": "array",
                        "description": "The FULL assignment map of the plan.",
                        "items": {
                          "type": "object",
                          "required": [
                            "sku",
                            "slot"
                          ],
                          "properties": {
                            "sku": {
                              "type": "string",
                              "x-parser-schema-id": "<anonymous-schema-104>"
                            },
                            "slot": {
                              "type": "string",
                              "description": "The facility-layout location code of the forward slot.",
                              "x-parser-schema-id": "<anonymous-schema-105>"
                            }
                          },
                          "x-parser-schema-id": "SlotAssignment"
                        },
                        "x-parser-schema-id": "<anonymous-schema-103>"
                      },
                      "moves": {
                        "type": "array",
                        "description": "Sent by the producer; this consumer does not read it.",
                        "items": {
                          "type": "object",
                          "required": [
                            "sku",
                            "kind"
                          ],
                          "properties": {
                            "sku": {
                              "type": "string",
                              "x-parser-schema-id": "<anonymous-schema-107>"
                            },
                            "from_slot": {
                              "type": "string",
                              "description": "Omitted for an Assign.",
                              "x-parser-schema-id": "<anonymous-schema-108>"
                            },
                            "to_slot": {
                              "type": "string",
                              "description": "Omitted for a Vacate.",
                              "x-parser-schema-id": "<anonymous-schema-109>"
                            },
                            "kind": {
                              "type": "string",
                              "enum": [
                                "Assign",
                                "Relocate",
                                "Vacate"
                              ],
                              "x-parser-schema-id": "<anonymous-schema-110>"
                            }
                          },
                          "x-parser-schema-id": "SlotMove"
                        },
                        "x-parser-schema-id": "<anonymous-schema-106>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-98>"
                  }
                },
                "x-parser-schema-id": "<anonymous-schema-97>"
              }
            ],
            "x-parser-schema-id": "SlotPlanApprovedEvent"
          },
          "examples": [
            {
              "name": "approved",
              "summary": "Plan approved; SKU-1 and SKU-2 hold forward slots.",
              "payload": {
                "specversion": "1.0",
                "id": "5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d",
                "source": "/warehouse/slotting-optimization",
                "type": "com.warehouse.wms.slotting-optimization.slotplan.SlotPlanApproved",
                "subject": "plan-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                "time": "2026-10-08T12:30:00Z",
                "datacontenttype": "application/json",
                "dataschema": "urn:warehouse:slotting-optimization:events:SlotPlanApproved:v1",
                "data": {
                  "plan_id": "plan-3b0e8d2a-7c41-4f6a-9d15-2a8b6c4e1f07",
                  "site_id": "WH1",
                  "approved_at": "2026-10-08T12:30:00Z",
                  "assignments": [
                    {
                      "sku": "SKU-1",
                      "slot": "WH1-FWD-A01-01-01-A"
                    },
                    {
                      "sku": "SKU-2",
                      "slot": "WH1-FWD-A01-01-02-A"
                    }
                  ],
                  "moves": [
                    {
                      "sku": "SKU-1",
                      "to_slot": "WH1-FWD-A01-01-01-A",
                      "kind": "Assign"
                    },
                    {
                      "sku": "SKU-2",
                      "to_slot": "WH1-FWD-A01-01-02-A",
                      "kind": "Assign"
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
      "description": "facility-layout's integration topic. This service consumes `ZoneRegistered`\n(key `zoneId`), `LocationSlotRegistered` and `LocationSlotDecommissioned`\n(key `locationCode`) under a stable consumer group read from env\n`LAYOUT_CONSUMER_GROUP` when `LAYOUT_MODE=kafka`. Every other type is\nignored.\n",
      "publish": {
        "operationId": "consumeFacilityLayoutEvents",
        "summary": "Consume zones and location slots.",
        "description": "A location is joined to its zone through `zoneId` at detection time. A\nreserve bin is a Storage location (absent `role` = Storage) in a zone\nlisted in `RESERVE_ZONE_CODES` (default `RSV`). Decommissioning removes\nthe location and is irreversible.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "oneOf": [
            {
              "name": "ZoneRegistered",
              "title": "ZoneRegistered (consumed, facility-layout)",
              "summary": "A behavioural zone was added inside a site's area.",
              "description": "`type` = `com.warehouse.wms.facility-layout.zone.ZoneRegistered`, source\n`/warehouse/facility-layout`, dataschema\n`urn:warehouse:facility-layout:events:ZoneRegistered:v1`. Subject and Kafka\nkey = `zoneId`. `data` also carries `eventName`, `eventType` and\n`occurredAt`, which are ignored.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "zoneId",
                          "siteCode",
                          "zoneCode"
                        ],
                        "properties": {
                          "zoneId": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-113>"
                          },
                          "siteCode": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-114>"
                          },
                          "areaCode": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-115>"
                          },
                          "zoneCode": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-116>"
                          },
                          "temperatureClass": {
                            "type": "string",
                            "enum": [
                              "Ambient",
                              "Chilled",
                              "Frozen"
                            ],
                            "x-parser-schema-id": "<anonymous-schema-117>"
                          },
                          "hazmat": {
                            "type": "boolean",
                            "x-parser-schema-id": "<anonymous-schema-118>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-112>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-111>"
                  }
                ],
                "x-parser-schema-id": "ZoneRegisteredEvent"
              },
              "examples": [
                {
                  "name": "reserveZone",
                  "summary": "An ambient, non-hazmat reserve zone.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "2b1a0f9e-8d7c-4b6a-a594-837261504f3f",
                    "source": "/warehouse/facility-layout",
                    "type": "com.warehouse.wms.facility-layout.zone.ZoneRegistered",
                    "subject": "WH1-RSV-AMB",
                    "time": "2026-09-01T08:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:facility-layout:events:ZoneRegistered:v1",
                    "data": {
                      "eventName": "ZoneRegistered",
                      "eventType": "com.warehouse.wms.facility-layout.zone.ZoneRegistered",
                      "occurredAt": "2026-09-01T08:00:00Z",
                      "zoneId": "WH1-RSV-AMB",
                      "siteCode": "WH1",
                      "areaCode": "RSV",
                      "zoneCode": "RSV",
                      "temperatureClass": "Ambient",
                      "hazmat": false
                    }
                  }
                }
              ]
            },
            {
              "name": "LocationSlotRegistered",
              "title": "LocationSlotRegistered (consumed, facility-layout)",
              "summary": "A coded leaf slot now exists on the warehouse map.",
              "description": "`type` = `com.warehouse.wms.facility-layout.locationslot.LocationSlotRegistered`,\ndataschema `urn:warehouse:facility-layout:events:LocationSlotRegistered:v1`.\nSubject and Kafka key = `locationCode`. An absent `role` means Storage.\n`data` also carries `eventName`, `eventType` and `occurredAt`, which are\nignored.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "locationCode",
                          "zoneId"
                        ],
                        "properties": {
                          "locationCode": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-121>"
                          },
                          "aisleId": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-122>"
                          },
                          "zoneId": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-123>"
                          },
                          "locationType": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-124>"
                          },
                          "role": {
                            "type": "string",
                            "description": "Absent means Storage.",
                            "x-parser-schema-id": "<anonymous-schema-125>"
                          },
                          "dockFlow": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-126>"
                          },
                          "activities": {
                            "type": "array",
                            "items": {
                              "type": "string",
                              "x-parser-schema-id": "<anonymous-schema-128>"
                            },
                            "x-parser-schema-id": "<anonymous-schema-127>"
                          },
                          "maxWeightKg": {
                            "type": "number",
                            "x-parser-schema-id": "<anonymous-schema-129>"
                          },
                          "maxVolumeM3": {
                            "type": "number",
                            "x-parser-schema-id": "<anonymous-schema-130>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-120>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-119>"
                  }
                ],
                "x-parser-schema-id": "LocationSlotRegisteredEvent"
              },
              "examples": [
                {
                  "name": "reserveSlot",
                  "summary": "A reserve storage slot of 1.2 m3 and 800 kg.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "3c2b1a0f-9e8d-4c7b-a695-8372615a4f3d",
                    "source": "/warehouse/facility-layout",
                    "type": "com.warehouse.wms.facility-layout.locationslot.LocationSlotRegistered",
                    "subject": "WH1-RSV-A07-03-02-B",
                    "time": "2026-09-01T08:05:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:facility-layout:events:LocationSlotRegistered:v1",
                    "data": {
                      "eventName": "LocationSlotRegistered",
                      "eventType": "com.warehouse.wms.facility-layout.locationslot.LocationSlotRegistered",
                      "occurredAt": "2026-09-01T08:05:00Z",
                      "locationCode": "WH1-RSV-A07-03-02-B",
                      "aisleId": "WH1-RSV-AMB-A07",
                      "zoneId": "WH1-RSV-AMB",
                      "locationType": "PalletBin",
                      "role": "Storage",
                      "maxWeightKg": 800,
                      "maxVolumeM3": 1.2
                    }
                  }
                }
              ]
            },
            {
              "name": "LocationSlotDecommissioned",
              "title": "LocationSlotDecommissioned (consumed, facility-layout)",
              "summary": "A coded slot was permanently retired.",
              "description": "`type` = `com.warehouse.wms.facility-layout.locationslot.LocationSlotDecommissioned`,\ndataschema `urn:warehouse:facility-layout:events:LocationSlotDecommissioned:v1`.\nSubject and Kafka key = `locationCode`. Irreversible: the location is\nremoved from the local copy.\n",
              "contentType": "application/cloudevents+json",
              "tags": [
                {
                  "name": "consumed"
                }
              ],
              "payload": {
                "allOf": [
                  "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload.allOf[0]",
                  {
                    "type": "object",
                    "properties": {
                      "data": {
                        "type": "object",
                        "required": [
                          "locationCode"
                        ],
                        "properties": {
                          "locationCode": {
                            "type": "string",
                            "x-parser-schema-id": "<anonymous-schema-133>"
                          }
                        },
                        "x-parser-schema-id": "<anonymous-schema-132>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-131>"
                  }
                ],
                "x-parser-schema-id": "LocationSlotDecommissionedEvent"
              },
              "examples": [
                {
                  "name": "decommissioned",
                  "summary": "A reserve slot retired.",
                  "payload": {
                    "specversion": "1.0",
                    "id": "1a0f9e8d-7c6b-4a5f-b493-726150493e2d",
                    "source": "/warehouse/facility-layout",
                    "type": "com.warehouse.wms.facility-layout.locationslot.LocationSlotDecommissioned",
                    "subject": "WH1-RSV-A07-03-03-B",
                    "time": "2026-10-01T08:00:00Z",
                    "datacontenttype": "application/json",
                    "dataschema": "urn:warehouse:facility-layout:events:LocationSlotDecommissioned:v1",
                    "data": {
                      "eventName": "LocationSlotDecommissioned",
                      "eventType": "com.warehouse.wms.facility-layout.locationslot.LocationSlotDecommissioned",
                      "occurredAt": "2026-10-01T08:00:00Z",
                      "locationCode": "WH1-RSV-A07-03-03-B"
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
      "description": "order-management's integration topic. This service consumes ONLY\n`SiteSkuDemandChanged` (ADR 0015; the PII-free demand projection of its\nADR 0035, amended by its ADR 0044), keyed\n`<source_order_id>/line/<line_no>` so one line's demand stream is totally\nordered on its own partition, under a stable consumer group read from env\n`DEMAND_CONSUMER_GROUP` when `DEMAND_MODE=kafka`. Every other type on the\ntopic (OrderAllocated, OrderPartiallyAllocated, OrderRepromised, anything\nfuture) is ignored.\n",
      "publish": {
        "operationId": "consumeOrderManagementDemandEvents",
        "summary": "Consume the site/SKU demand projection.",
        "description": "Each fact feeds the `site_sku_demand_lines` copy and appends its signed\ndelta (`+demanded_units` for ACTIVE, `-demanded_units` for REMOVED) to\n`site_sku_demand_history`: the rolling demand rate a DEMAND_COVER\npolicy is sized from is the net history sum over its trailing\n`demandWindowDays`, clamped at 0 (ADR 0015). The CloudEvents `id` claim\nand the effect commit in one transaction; the offset is committed\nafterwards, so a line's facts apply in emission order.\n",
        "tags": [
          {
            "name": "consumed"
          }
        ],
        "message": {
          "name": "SiteSkuDemandChanged",
          "title": "SiteSkuDemandChanged (consumed, order-management)",
          "summary": "One source order line's site/SKU demand became ACTIVE or REMOVED.",
          "description": "order-management's PII-free demand projection (its ADR 0035, amended by\nits ADR 0044), restated here independently — never imported from its\ncode. `type` =\n`com.warehouse.wes.order-management.siteskudemand.SiteSkuDemandChanged`,\nsource `/warehouse/order-management`, dataschema\n`urn:warehouse:order-management:events:SiteSkuDemandChanged:v1`.\nSubject and Kafka key = `<source_order_id>/line/<line_no>` — the LINE is\nthe stream identity, so one line's demand history is totally ordered on\nits own partition. `state` is `ACTIVE` (the line's demand exists at the\nsite) or `REMOVED` (a cancellation took it away; `demanded_units`\nrepeats the quantity it removes). `due_at` is the line's promise-group\ncutoff, else the order-level promise date. The consumer reads every\nfield; no customer PII ever appears on this event.\n",
          "contentType": "application/cloudevents+json",
          "tags": [
            {
              "name": "consumed"
            }
          ],
          "payload": {
            "allOf": [
              "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload.allOf[0]",
              {
                "type": "object",
                "properties": {
                  "data": {
                    "type": "object",
                    "required": [
                      "source_order_id",
                      "line_no",
                      "site_id",
                      "sku",
                      "demanded_units",
                      "due_at",
                      "state",
                      "assignment_version"
                    ],
                    "properties": {
                      "source_order_id": {
                        "type": "string",
                        "description": "The order whose line this demand derives from.",
                        "x-parser-schema-id": "<anonymous-schema-136>"
                      },
                      "line_no": {
                        "type": "integer",
                        "minimum": 1,
                        "description": "The 1-based line number within the source order.",
                        "x-parser-schema-id": "<anonymous-schema-137>"
                      },
                      "site_id": {
                        "type": "string",
                        "description": "The site the line's demand projects to.",
                        "x-parser-schema-id": "<anonymous-schema-138>"
                      },
                      "sku": {
                        "type": "string",
                        "description": "The line's SKU.",
                        "x-parser-schema-id": "<anonymous-schema-139>"
                      },
                      "demanded_units": {
                        "type": "integer",
                        "minimum": 1,
                        "description": "The line's quantity; a REMOVED fact repeats the quantity it removes.",
                        "x-parser-schema-id": "<anonymous-schema-140>"
                      },
                      "due_at": {
                        "type": "string",
                        "format": "date-time",
                        "description": "The line's promise cutoff",
                        "else the order-level promise date.": null,
                        "x-parser-schema-id": "<anonymous-schema-141>"
                      },
                      "state": {
                        "type": "string",
                        "enum": [
                          "ACTIVE",
                          "REMOVED"
                        ],
                        "description": "ACTIVE — the demand exists at the site; REMOVED — a cancellation took it away.",
                        "x-parser-schema-id": "<anonymous-schema-142>"
                      },
                      "assignment_version": {
                        "type": "string",
                        "enum": [
                          "static-site-v1",
                          "order-site-v1"
                        ],
                        "description": "The site-assignment regime that produced the fact (order-management's ADR 0044).",
                        "x-parser-schema-id": "<anonymous-schema-143>"
                      }
                    },
                    "x-parser-schema-id": "<anonymous-schema-135>"
                  }
                },
                "x-parser-schema-id": "<anonymous-schema-134>"
              }
            ],
            "x-parser-schema-id": "SiteSkuDemandChangedEvent"
          },
          "examples": [
            {
              "name": "active",
              "summary": "A line's demand becomes ACTIVE at the site.",
              "payload": {
                "specversion": "1.0",
                "id": "7c2d9e1f-3a4b-4c5d-8e9f-0a1b2c3d4e5f",
                "source": "/warehouse/order-management",
                "type": "com.warehouse.wes.order-management.siteskudemand.SiteSkuDemandChanged",
                "subject": "ord-7c9e6679-7d5a-4b37-b2f1-93b0c4a1d8f2/line/3",
                "time": "2026-11-28T12:00:00Z",
                "datacontenttype": "application/json",
                "dataschema": "urn:warehouse:order-management:events:SiteSkuDemandChanged:v1",
                "data": {
                  "source_order_id": "ord-7c9e6679-7d5a-4b37-b2f1-93b0c4a1d8f2",
                  "line_no": 3,
                  "site_id": "WH2",
                  "sku": "SKU-1",
                  "demanded_units": 7,
                  "due_at": "2026-11-30T18:00:00Z",
                  "state": "ACTIVE",
                  "assignment_version": "static-site-v1"
                }
              }
            },
            {
              "name": "removed",
              "summary": "A cancellation removes the line's demand at the site.",
              "payload": {
                "specversion": "1.0",
                "id": "8d3e0f2a-4b5c-4d6e-9f0a-1b2c3d4e5f6a",
                "source": "/warehouse/order-management",
                "type": "com.warehouse.wes.order-management.siteskudemand.SiteSkuDemandChanged",
                "subject": "ord-7c9e6679-7d5a-4b37-b2f1-93b0c4a1d8f2/line/3",
                "time": "2026-11-28T15:30:00Z",
                "datacontenttype": "application/json",
                "dataschema": "urn:warehouse:order-management:events:SiteSkuDemandChanged:v1",
                "data": {
                  "source_order_id": "ord-7c9e6679-7d5a-4b37-b2f1-93b0c4a1d8f2",
                  "line_no": 3,
                  "site_id": "WH2",
                  "sku": "SKU-1",
                  "demanded_units": 7,
                  "due_at": "2026-11-30T18:00:00Z",
                  "state": "REMOVED",
                  "assignment_version": "static-site-v1"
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
      "ReplenishmentRequested": "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0]",
      "ReplenishmentPriorityRaised": "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[1]",
      "ReplenishmentCompleted": "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[2]",
      "ReplenishmentCancelled": "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[3]",
      "ReplenishmentPolicyDeclared": "$ref:$.channels.warehouse.pick-face-replenishment.analytics.subscribe.message.oneOf[3]",
      "ReplenishmentRequestedAnalytics": "$ref:$.channels.warehouse.pick-face-replenishment.analytics.subscribe.message.oneOf[0]",
      "ReplenishmentCompletedAnalytics": "$ref:$.channels.warehouse.pick-face-replenishment.analytics.subscribe.message.oneOf[1]",
      "ReplenishmentCancelledAnalytics": "$ref:$.channels.warehouse.pick-face-replenishment.analytics.subscribe.message.oneOf[2]",
      "SiteSkuDemandChanged": "$ref:$.channels.warehouse.order-management.events.publish.message",
      "BinStockLevelChanged": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[0]",
      "StockRelocated": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[1]",
      "SlotPlanApproved": "$ref:$.channels.warehouse.slotting-optimization.events.publish.message",
      "ZoneRegistered": "$ref:$.channels.warehouse.facility.events.publish.message.oneOf[0]",
      "LocationSlotRegistered": "$ref:$.channels.warehouse.facility.events.publish.message.oneOf[1]",
      "LocationSlotDecommissioned": "$ref:$.channels.warehouse.facility.events.publish.message.oneOf[2]",
      "ProductPackLevelDeclared": "$ref:$.channels.warehouse.product-master.events.publish.message.oneOf[0]",
      "ProductPackLevelRetired": "$ref:$.channels.warehouse.product-master.events.publish.message.oneOf[1]"
    },
    "schemas": {
      "ProductPackLevelDeclaredEvent": "$ref:$.channels.warehouse.product-master.events.publish.message.oneOf[0].payload",
      "ProductPackLevelRetiredEvent": "$ref:$.channels.warehouse.product-master.events.publish.message.oneOf[1].payload",
      "CloudEventEnvelope": "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload.allOf[0]",
      "ReplenishmentRequestedEvent": "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[0].payload",
      "ReplenishmentPriorityRaisedEvent": "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[1].payload",
      "ReplenishmentCompletedEvent": "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[2].payload",
      "ReplenishmentCancelledEvent": "$ref:$.channels.warehouse.pick-face-replenishment.events.subscribe.message.oneOf[3].payload",
      "ReplenishmentPolicyDeclaredEvent": "$ref:$.channels.warehouse.pick-face-replenishment.analytics.subscribe.message.oneOf[3].payload",
      "SiteSkuDemandChangedEvent": "$ref:$.channels.warehouse.order-management.events.publish.message.payload",
      "BinStockLevelChangedEvent": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[0].payload",
      "StockRelocatedEvent": "$ref:$.channels.warehouse.inventory.events.publish.message.oneOf[1].payload",
      "SlotAssignment": "$ref:$.channels.warehouse.slotting-optimization.events.publish.message.payload.allOf[1].properties.data.properties.assignments.items",
      "SlotMove": "$ref:$.channels.warehouse.slotting-optimization.events.publish.message.payload.allOf[1].properties.data.properties.moves.items",
      "SlotPlanApprovedEvent": "$ref:$.channels.warehouse.slotting-optimization.events.publish.message.payload",
      "ZoneRegisteredEvent": "$ref:$.channels.warehouse.facility.events.publish.message.oneOf[0].payload",
      "LocationSlotRegisteredEvent": "$ref:$.channels.warehouse.facility.events.publish.message.oneOf[1].payload",
      "LocationSlotDecommissionedEvent": "$ref:$.channels.warehouse.facility.events.publish.message.oneOf[2].payload"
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
  