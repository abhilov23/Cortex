# Core Source

This directory contains the planned implementation areas for the memory
runtime. Keep each area focused on its domain and make dependencies explicit.

| Directory                                     | Responsibility                                        |
| --------------------------------------------- | ----------------------------------------------------- |
| [representation/](./representation/README.md) | Memory records, types, and metadata                   |
| [formation/](./formation/README.md)           | Turning observations into validated memory candidates |
| [retrieval/](./retrieval/README.md)           | Finding, filtering, scoring, and selecting memories   |
| [context/](./context/README.md)               | Preparing selected memories for agent context         |
| [policies/](./policies/README.md)             | Configurable rules for memory behavior                |
| [runtime/](./runtime/README.md)               | Coordinating the public memory workflow               |

This is the initial MVP boundary described in the repository README. Additional
engines and standalone packages should be introduced when their responsibilities
and interfaces are established.
