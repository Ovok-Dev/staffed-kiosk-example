import type { LoginResult, Ovok } from "@ovok/core";

export type NurseCredentials = { email: string; password: string };

type LoginClient = Pick<Ovok["auth"], "login" | "selectLoginProject">;

/** Signs a nurse in to the station's own project, also when their account exists in several projects of the tenant. */
export async function signInNurse(auth: LoginClient, tenantCode: string, credentials: NurseCredentials): Promise<LoginResult> {
  const result = await auth.login({ profileType: "Practitioner", ...credentials });
  if (result.status !== "project-required") return result;
  return auth.selectLoginProject(result.selection, tenantCode);
}
