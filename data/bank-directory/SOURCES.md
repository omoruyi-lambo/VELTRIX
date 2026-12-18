# SORELO bank directory attribution

This directory contains a country-sharded import of the **SWIFT/BIC Codes
Database v2026.08** published by [ListBase.org](https://listbase.org/) and
released in the [listbase-org/swift-bic-codes-databases](https://github.com/listbase-org/swift-bic-codes-databases)
repository.

- Source release: `v2026.08`
- Licence: MIT
- Source data: SWIFT/BIC records from public registries
- Imported fields: country code, SWIFT/BIC, bank name, city and branch
- Runtime behavior: local files only; no bank API, key or network request

The directory is a reference dataset. A record does not prove that a bank
accepts a particular currency, payment method or SORELO transfer route.
