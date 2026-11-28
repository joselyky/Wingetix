# Security Policy

## Supported Versions

Only the latest stable release branch of **Wingetix** actively receives security updates and patches. If you are running an older version, please upgrade via the built-in GitHub Auto-Updater or download the latest release from [GitHub Releases](https://github.com/joselyky/Wingetix/releases/latest).

| Version | Supported          |
| ------- | ------------------ |
| 1.2.x   | :white_check_mark: |
| 1.1.x   | :x:                |
| < 1.1.0 | :x:                |

---

## Security Architecture Principles

Wingetix interacts with Windows package management, Registry hives, and elevated PowerShell tasks. Security is enforced across the application through the following boundaries:

- **Process Isolation:** Renderer windows run with `contextIsolation: true` and `nodeIntegration: false`, exposing only a strict, audited IPC bridge (`preload.js`).
- **Cryptographic Package Verification:** Software installations and upgrades delegate exclusively to Microsoft's native **Windows Package Manager (`winget.exe`)**, which verifies publisher SHA-256 hashes prior to execution.
- **Zero Telemetry & Local Execution:** Wingetix collects no analytics, creates no remote user accounts, and transmits no installed software lists to third-party servers.
- **Filesystem & Registry Guardrails:** Deep Uninstaller v2 and Platform Shield enforce hard-coded exclusions protecting core Windows OS paths (`C:\Windows\System32`, `WinSxS`, `DriverStore`) and shared gaming ecosystems (`Steam`, `Epic Games`, `Riot Vanguard`, `Battle.net`, `EA`, `Ubisoft`, `GOG`).

---

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub Issues, Discussions, or Pull Requests.**

Instead, please report potential vulnerabilities privately through **GitHub Private Vulnerability Reporting**:

1. Navigate to the [**Security Advisories**](https://github.com/joselyky/Wingetix/security/advisories/new) page of this repository.
2. Click **Report a vulnerability** and include:
   - Affected Wingetix version and Windows build (`Windows 10` / `Windows 11`).
   - Clear step-by-step reproduction instructions or proof-of-concept (PoC).
   - Impact assessment (e.g., privilege escalation, arbitrary command execution, unintended path deletion).

### Response Timeline

- **Initial Acknowledgment:** Within **48–72 hours** of submission.
- **Triage & Remediation Plan:** Within **7 days** after reproducing the issue.
- **Coordinated Disclosure:** Once a patched release is published and verified, we welcome coordinated credit in the GitHub Security Advisory.

---

## Automated Dependency Bot Policy

To protect software supply-chain integrity, **we do not merge unsolicited dependency or lockfile Pull Requests opened by unverified third-party automated bots**. Dependency advisories are monitored directly via official GitHub Dependabot alerts and `npm audit`.
