import type { LoginResult } from "@ovok/core";
import { describe, expect, it, vi } from "vitest";

import { signInNurse } from "../src/lib/sign-in";

const TENANT_CODE = "ward-3";
const CREDENTIALS = { email: "nurse@example.org", password: "a test password" };
const signedIn = { status: "signed-in" } as LoginResult;
const projectRequired: LoginResult = {
  status: "project-required",
  selection: { email: CREDENTIALS.email },
  projects: [{ tenantCode: "ward-1", name: "Ward 1" }],
  hasMoreProjects: true,
};

function fakeAuth(loginResult: LoginResult) {
  return { login: vi.fn(async () => loginResult), selectLoginProject: vi.fn(async () => signedIn) };
}

describe("nurse sign-in", () => {
  it("picks the station's project when the account is in several", async () => {
    const auth = fakeAuth(projectRequired);
    await signInNurse(auth, TENANT_CODE, CREDENTIALS);
    expect(auth.selectLoginProject).toHaveBeenCalledWith({ email: CREDENTIALS.email }, TENANT_CODE);
  });

  it("finishes the sign-in with the picked project's session", async () => {
    expect(await signInNurse(fakeAuth(projectRequired), TENANT_CODE, CREDENTIALS)).toBe(signedIn);
  });

  it("picks no project when the account is in one", async () => {
    const auth = fakeAuth(signedIn);
    await signInNurse(auth, TENANT_CODE, CREDENTIALS);
    expect(auth.selectLoginProject).not.toHaveBeenCalled();
  });
});
