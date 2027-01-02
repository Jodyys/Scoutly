# Scoutly — AI Job Hunter & Autopilot Platform with DevSecOps CI/CD

[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=Jodyys_Scoutly&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=Jodyys_Scoutly)
[![Security Rating](https://sonarcloud.io/api/project_badges/measure?project=Jodyys_Scoutly&metric=security_rating)](https://sonarcloud.io/summary/new_code?id=Jodyys_Scoutly)
[![Reliability Rating](https://sonarcloud.io/api/project_badges/measure?project=Jodyys_Scoutly&metric=reliability_rating)](https://sonarcloud.io/summary/new_code?id=Jodyys_Scoutly)
[![Maintainability Rating](https://sonarcloud.io/api/project_badges/measure?project=Jodyys_Scoutly&metric=sqale_rating)](https://sonarcloud.io/summary/new_code?id=Jodyys_Scoutly)
[![Live Demo](https://img.shields.io/badge/Live-scoutly.jodyys.web.id-10b981?style=flat)](https://scoutly.jodyys.web.id)

## Overview

**Scoutly** is a self-hosted **AI Job Hunter & Application Autopilot** platform built with **Next.js 16**, **TypeScript**, and **PostgreSQL 17**. It automatically aggregates relevant roles from public job APIs and forwarded Email Job Alerts (LinkedIn, JobStreet, Glints, Dealls, Kalibrr via read-only IMAP), evaluates candidate fit using a multi-provider LLM failover gateway, drafts tailored CVs & cover letters (with 1-click ATS PDF export), and sends actionable match cards to a **Two-Way Telegram Bot**.

The platform is delivered through an automated **7-stage Jenkins DevSecOps pipeline** enforcing **Vitest (55 tests)**, **Semgrep SAST**, **SonarCloud Quality Gate (`A/A/A/A`)**, **Trivy strict 0-CRITICAL container scanning**, and **HashiCorp Vault AppRole** secret injection.

---

## Features

- Multi-provider LLM failover gateway (Groq → Google Gemini → OpenRouter) with deterministic fallback
- Automated job collectors (Remotive, Arbeitnow, WeWorkRemotely, RemoteOK, Greenhouse, Jooble, JSearch, and read-only TLS IMAP Email Job Alerts)
- Autopilot Pipeline: AI Match/Gap scoring + auto-generated Tailored CV & Cover Letter + 1-click ATS PDF export
- Two-Way Telegram Bot with structured Match/Gap cards and inline action buttons (`Apply`, `Skip`, `Draft Cover Letter`, `Buka Link`)
- Auto-updating Android WebView APK built via GitHub Actions
- 7-stage Jenkins DevSecOps pipeline with Semgrep, SonarCloud, Trivy, HashiCorp Vault, DB migration, and Auto-Rollback

---

## Tech Stack

- **Application:** Next.js 16 (App Router), React 19, TypeScript, PostgreSQL 17, Vitest
- **Mobile:** Android WebView APK (Kotlin, Gradle, GitHub Actions)
- **CI/CD & DevSecOps:** Jenkins, Semgrep, SonarCloud, Trivy, Docker, Docker Hub
- **Infrastructure & Security:** HashiCorp Vault (Raft + AppRole + `tmpfs`), Caddy (Auto-HTTPS & CSP), Fail2Ban

---

## CI/CD Pipeline

| Stage | Description |
|-------|-------------|
| 1. Checkout | Retrieve source code from GitHub via webhook trigger |
| 2. Sync Repo & Run Tests | Run `npm run typecheck` and `vitest run` (55 unit tests) in `node:22-alpine` |
| 3. Security Audit | Check for tracked secrets, run `npm audit`, **Semgrep SAST** (strict ERROR gate), and **SonarCloud Quality Gate** |
| 4. Build Docker Image | Snapshot `:rollback` tag and build hardened `jodyys/scoutly-web` Alpine image (package managers stripped) |
| 5. Trivy Container Scan | Enforce strict **0 CRITICAL CVE** gate (`--exit-code 1`) |
| 6. Push to Docker Hub | Push tagged commit & `latest` image to Docker Hub |
| 7. Vault Pull, Deploy & Migrate | Pull secrets via **HashiCorp Vault AppRole** to RAM-only `tmpfs`, deploy via Docker Compose, run `db/migrate.mjs`, verify `/api/health` (auto-rollback on failure), and notify Telegram |

---

## Project Workflow

```text
GitHub (Push to main)
      │
      ▼
Jenkins DevSecOps Pipeline
      │
      ├── Typecheck & Vitest (55 Unit Tests)
      ├── Semgrep SAST (OWASP Top 10 + Secrets)
      ├── SonarCloud Quality Gate (A / A / A / A)
      ├── Hardened Docker Build
      ├── Trivy Strict 0-CRITICAL Scan
      ├── Push to Docker Hub
      └── Pull Secrets from HashiCorp Vault (AppRole -> RAM tmpfs)
               │
               ▼
      Docker Compose Deploy + DB Migrate + Auto-Rollback
               │
               ▼
      Caddy Reverse Proxy (Auto-HTTPS)
               │
               ▼
      https://scoutly.jodyys.web.id + Telegram Autopilot Bot
```

---

## Author

**Devin Jodiyudanto** — [jodyys.web.id](https://jodyys.web.id)
