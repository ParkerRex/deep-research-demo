import assert from "node:assert/strict";
import { formatFinding, scanText } from "./check-repository-pii";

function runTests(): void {
  {
    const source = [
      'email: "researcher@example.com"',
      'email: "developer@subdomain.example.org"',
      'email: "security@github.com"',
      'repository: "https://github.com/example/repository"',
      'phone: "+1 (202) 555-0142"',
      'streetAddress: "123 Main Street"',
    ].join("\n");

    assert.deepEqual(scanText(source), []);
  }

  {
    const email = ["person", "private-domain.dev"].join("@");
    const findings = scanText(`email: "${email}"`);

    assert.deepEqual(findings, [{ code: "EMAIL", line: 1 }]);
    assert.ok(!("value" in findings[0]));

    const output = formatFinding({
      ...findings[0],
      revision: "WORKTREE",
      file: "fixture.ts",
    });
    assert.ok(!output.includes(email));
    assert.equal(output, "EMAIL\trevision=WORKTREE\tfile=fixture.ts\tline=1");
  }

  {
    const phone = ["+1", "212", "867", "5309"].join(" ");
    const profile = ["https://linkedin.com", "in", "real-person"].join("/");
    const source = [
      "const phoneNumber = derivePhoneNumber(input)",
      `phoneNumber: "${phone}"`,
      `linkedinUrl: "${profile}"`,
    ].join("\n");

    assert.deepEqual(scanText(source), [
      { code: "PERSONAL_PHONE", line: 2 },
      { code: "PERSONAL_PROFILE_URL", line: 3 },
    ]);
  }
}

runTests();
console.log("Repository PII scanner tests passed.");
