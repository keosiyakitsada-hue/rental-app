import { beforeAll, describe, expect, it } from "vitest";
import {
  signup,
  success,
  rpc,
  service,
  password,
  verifyEmail,
  marker,
} from "./helpers";
let a: Awaited<ReturnType<typeof signup>>,
  b: Awaited<ReturnType<typeof signup>>;
let orgA: string,
  orgB: string,
  propertyA: string,
  propertyB: string,
  roomA: string,
  tenantA: string,
  invoiceA: string,
  planId: string;
describe("real local Supabase Auth → REST → SQL → Storage", () => {
  beforeAll(async () => {
    a = await signup("owner-a");
    b = await signup("owner-b");
  });
  it("confirms signup through delivered email and signs in with a real JWT", async () => {
    const denied = await a.c.auth.signInWithPassword({
      email: a.email,
      password: "invalid-password",
    });
    expect(denied.error).not.toBeNull();
    const logged = await success(
      a.c.auth.signInWithPassword({ email: a.email, password }),
    );
    expect(logged.session?.access_token).toBeTruthy();
    expect((await success(a.c.auth.getUser())).user?.id).toBe(a.id);
  });
  it("creates organizations and properties atomically with the eligible trial", async () => {
    const details = {
      full_name: "Local owner",
      phone: "02055555555",
      property_name: "Property " + marker,
      country: "Laos",
      province: "Test province",
      district: "Test district",
      property_type: "dormitory",
      property_status: "operating",
      planned_rooms: 3,
      terms_accepted: true,
    };
    orgA = await rpc<string>(a.c, "complete_onboarding", {
      p_details: details,
    });
    orgB = await rpc<string>(b.c, "complete_onboarding", {
      p_details: { ...details, property_name: "Other property" },
    });
    propertyA = (
      await success(
        a.c.from("properties").select("id").eq("org_id", orgA).single(),
      )
    ).id;
    propertyB = (
      await success(
        b.c.from("properties").select("id").eq("org_id", orgB).single(),
      )
    ).id;
    const sub = await success(
      a.c.from("subscriptions").select("*").eq("org_id", orgA).single(),
    );
    expect(sub.status).toBe("trial");
    expect(Date.parse(sub.trial_ends_at) - Date.now()).toBeGreaterThan(
      13 * 864e5,
    );
    planId = sub.plan_id;
  });
  it("creates an occupied room and tenant through PostgREST", async () => {
    roomA = (
      await success(
        a.c
          .from("rooms")
          .insert({
            org_id: orgA,
            property_id: propertyA,
            room_no: "101",
            rent_lak: 1000000,
          })
          .select("id")
          .single(),
      )
    ).id;
    tenantA = (
      await success(
        a.c
          .from("tenants")
          .insert({
            org_id: orgA,
            room_id: roomA,
            name: "Local tenant",
            start_date: "2026-01-01",
          })
          .select("id")
          .single(),
      )
    ).id;
    expect(
      (
        await success(
          a.c.from("rooms").select("status").eq("id", roomA).single(),
        )
      ).status,
    ).toBe("occupied");
  });
  it("generates a transactional invoice and records partial payments without duplicates", async () => {
    invoiceA = await rpc<string>(a.c, "generate_invoice", {
      p_org: orgA,
      p_room: roomA,
      p_tenant: tenantA,
      p_month: "2026-11-01",
      p_water_prev: 0,
      p_water_curr: 10,
      p_elec_prev: 0,
      p_elec_curr: 10,
    });
    const invoice = await success(
      a.c
        .from("invoices")
        .select("*,rooms!inner(room_no,property_id),tenants(name,phone)")
        .eq("id", invoiceA)
        .single(),
    );
    expect(invoice.total_lak).toBe(1065000);
    expect(invoice.rooms.room_no).toBe("101");
    const args = {
      p_org: orgA,
      p_invoice: invoiceA,
      p_amount: 500000,
      p_method: "cash",
      p_reference: "Local QA",
      p_request: crypto.randomUUID(),
    };
    const payment = await rpc<string>(a.c, "record_payment", args);
    expect(await rpc(a.c, "record_payment", args)).toBe(payment);
    expect(
      (
        await success(
          a.c.from("payments").select("*").eq("invoice_id", invoiceA),
        )
      ).length,
    ).toBe(1);
    const over = await a.c.rpc("record_payment", {
      ...args,
      p_amount: 1000000,
      p_request: crypto.randomUUID(),
    });
    expect(over.error?.message).toContain("exceeds balance");
    await rpc(a.c, "record_payment", {
      ...args,
      p_amount: 565000,
      p_request: crypto.randomUUID(),
    });
    expect(
      (
        await success(
          a.c.from("invoices").select("status").eq("id", invoiceA).single(),
        )
      ).status,
    ).toBe("paid");
  });
  it("enforces owner A/B isolation with actual Auth tokens and rejects forged relations", async () => {
    expect(
      await success(b.c.from("rooms").select("*").eq("id", roomA)),
    ).toEqual([]);
    expect(
      await success(b.c.from("payments").select("*").eq("org_id", orgA)),
    ).toEqual([]);
    expect(
      (
        await b.c.rpc("record_payment", {
          p_org: orgA,
          p_invoice: invoiceA,
          p_amount: 1,
          p_method: "cash",
          p_reference: "",
          p_request: crypto.randomUUID(),
        })
      ).error?.message,
    ).toBe("forbidden");
    expect(
      (
        await a.c
          .from("rooms")
          .insert({ org_id: orgA, property_id: propertyB, room_no: "forged" })
      ).error,
    ).not.toBeNull();
    expect(
      (
        await a.c.from("invoices").insert({
          org_id: orgA,
          room_id: roomA,
          month: "2026-12-01",
          total_lak: 1,
        })
      ).error,
    ).not.toBeNull();
  });
  it("records contracts, deposits, expenses, maintenance and non-overlapping reservations", async () => {
    await success(
      a.c.from("contracts").insert({
        org_id: orgA,
        room_id: roomA,
        tenant_id: tenantA,
        start_date: "2026-01-01",
        rent_lak: 1000000,
      }),
    );
    await success(
      a.c
        .from("deposits")
        .insert({ org_id: orgA, tenant_id: tenantA, amount_lak: 1000000 }),
    );
    await success(
      a.c.from("expenses").insert({
        org_id: orgA,
        property_id: propertyA,
        title: "Local repair",
        category: "repair",
        amount_lak: 20000,
      }),
    );
    await success(
      a.c.from("maintenance").insert({
        org_id: orgA,
        property_id: propertyA,
        room_id: roomA,
        title: "Local inspection",
      }),
    );
    expect(
      (await success(a.c.from("notifications").select("*").eq("org_id", orgA)))
        .length,
    ).toBe(1);
    await success(
      a.c.from("reservations").insert({
        org_id: orgA,
        room_id: roomA,
        guest_name: "Local guest",
        check_in: "2027-01-01",
        check_out: "2027-01-10",
      }),
    );
    expect(
      (
        await a.c.from("reservations").insert({
          org_id: orgA,
          room_id: roomA,
          guest_name: "Overlap",
          check_in: "2027-01-05",
          check_out: "2027-01-15",
        })
      ).error?.message,
    ).toContain("overlaps");
  });
  it("uploads a private subscription slip and preserves admin review workflows", async () => {
    const path = orgA + "/" + crypto.randomUUID() + ".png";
    const body = Uint8Array.from(
      atob(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lWQAAAAASUVORK5CYII=",
      ),
      (c) => c.charCodeAt(0),
    );
    await success(
      a.c.storage
        .from("slips")
        .upload(path, body, { contentType: "image/png" }),
    );
    expect(
      (await b.c.storage.from("slips").createSignedUrl(path, 60)).error,
    ).not.toBeNull();
    const submission = await success(
      a.c
        .from("payment_submissions")
        .insert({
          org_id: orgA,
          plan_id: planId,
          amount_lak: 100000,
          slip_path: path,
        })
        .select("id")
        .single(),
    );
    expect(
      (await a.c.rpc("approve_payment", { p_submission: submission.id })).error
        ?.message,
    ).toBe("forbidden");
    const admin = await signup("platform-admin");
    await success(
      service.from("platform_admins").insert({ user_id: admin.id }),
    );
    const signed = await success(
      admin.c.storage.from("slips").createSignedUrl(path, 60),
    );
    expect((await fetch(signed.signedUrl)).ok).toBe(true);
    await rpc(admin.c, "approve_payment", { p_submission: submission.id });
    expect(
      (
        await success(
          a.c
            .from("subscriptions")
            .select("status")
            .eq("org_id", orgA)
            .single(),
        )
      ).status,
    ).toBe("active");
    expect(
      (await admin.c.rpc("approve_payment", { p_submission: submission.id }))
        .error?.message,
    ).toContain("already reviewed");
  });
  it("redeems staff invitations once and revokes access without refreshing the JWT", async () => {
    const staff = await signup("staff");
    const token = await rpc<string>(a.c, "create_invitation", {
      p_org: orgA,
      p_email: staff.email,
      p_role: "staff",
      p_tenant: null,
    });
    expect(
      (await b.c.rpc("accept_invitation", { p_token: token })).error?.message,
    ).toContain("invalid");
    await rpc(staff.c, "accept_invitation", { p_token: token });
    expect(
      (await success(staff.c.from("rooms").select("*").eq("org_id", orgA)))
        .length,
    ).toBe(1);
    expect(await success(staff.c.from("invoices").select("*"))).toEqual([]);
    expect(
      (await staff.c.rpc("accept_invitation", { p_token: token })).error,
    ).not.toBeNull();
    await rpc(a.c, "manage_member", {
      p_org: orgA,
      p_user: staff.id,
      p_role: "manager",
    });
    expect((await success(staff.c.from("invoices").select("*"))).length).toBe(
      1,
    );
    await rpc(a.c, "manage_member", {
      p_org: orgA,
      p_user: staff.id,
      p_role: null,
    });
    expect(await success(staff.c.from("rooms").select("*"))).toEqual([]);
  });
  it("scopes the tenant portal and ends access when the tenancy ends", async () => {
    const tenant = await signup("tenant");
    const token = await rpc<string>(a.c, "create_invitation", {
      p_org: orgA,
      p_email: tenant.email,
      p_role: "tenant",
      p_tenant: tenantA,
    });
    await rpc(tenant.c, "accept_invitation", { p_token: token });
    expect(
      (
        await success(
          tenant.c
            .from("invoices")
            .select("*,rooms!inner(room_no,property_id),tenants(name,phone)"),
        )
      ).length,
    ).toBe(1);
    expect((await success(tenant.c.from("payments").select("*"))).length).toBe(
      2,
    );
    expect((await success(tenant.c.from("contracts").select("*"))).length).toBe(
      1,
    );
    await success(
      a.c
        .from("tenants")
        .update({ active: false, end_date: "2026-11-28" })
        .eq("id", tenantA),
    );
    expect(await success(tenant.c.from("invoices").select("*"))).toEqual([]);
  });
  it("delivers recovery email and changes only a local QA password", async () => {
    await success(a.c.auth.resetPasswordForEmail(a.email));
    await verifyEmail(a.c, a.email, "recovery");
    const next = "Local-reset-" + crypto.randomUUID();
    await success(a.c.auth.updateUser({ password: next }));
    await success(a.c.auth.signOut());
    expect((await a.c.auth.getSession()).data.session).toBeNull();
    expect(
      (
        await success(
          a.c.auth.signInWithPassword({ email: a.email, password: next }),
        )
      ).session,
    ).not.toBeNull();
  });
  it("does not disclose another organization subscription status through the helper RPC", async () => {
    expect(await rpc(a.c, "subscription_active", { p_org: orgA })).toBe(true);
    expect(await rpc(a.c, "subscription_active", { p_org: orgB })).toBe(false);
  });
});
