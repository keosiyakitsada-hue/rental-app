import { test, expect } from "@playwright/test";
const stagingRef = process.env.HOMORA_E2E_STAGING_REF;
const writable =
  !!stagingRef &&
  stagingRef !== "hotmvdyexbhuygxhecjz" &&
  process.env.HOMORA_E2E_ALLOW_WRITES === "staging";
test.skip(
  !process.env.HOMORA_E2E_URL,
  "A working preview or staging URL must be supplied.",
);
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("homora_lang", "en"));
  // Never let these tests contact the existing production Supabase backend.
  await page.route("**/*.supabase.co/**", async (route) => {
    if (
      !stagingRef ||
      new URL(route.request().url()).hostname !== stagingRef + ".supabase.co"
    )
      return route.abort("blockedbyclient");
    return route.continue();
  });
});
test("switches languages without losing input and fits the viewport", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill("test@example.test");
  await page.getByRole("button", { name: "ລາວ", exact: true }).click();
  await expect(page.getByLabel("ອີເມວ", { exact: true })).toHaveValue(
    "test@example.test",
  );
  await expect(page.locator("html")).toHaveAttribute("lang", "lo");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "lo");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("staff self-registration requires an invitation", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Role", { exact: true }).selectOption("staff");
  await expect(
    page.getByRole("button", { name: "Next", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText(
      "Staff and tenants must use a secure invitation from the property owner.",
    ),
  ).toBeVisible();
});
test("staging owner completes property → room → tenant → invoice → partial payment → receipt", async ({
  page,
}) => {
  test.skip(
    !writable ||
      !process.env.HOMORA_E2E_EMAIL ||
      !process.env.HOMORA_E2E_PASSWORD,
    "Explicit disposable staging project and owner credentials required.",
  );
  const marker = "E2E-" + Date.now();
  await page.goto("/");
  await page
    .getByLabel("Email", { exact: true })
    .fill(process.env.HOMORA_E2E_EMAIL!);
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.HOMORA_E2E_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/dashboard");
  await page.goto("/properties");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Property name", { exact: true }).fill(marker);
  await dialog.getByLabel("Province", { exact: true }).fill("Test province");
  await dialog.getByLabel("District", { exact: true }).fill("Test district");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page
    .getByRole("combobox", { name: "Properties", exact: true })
    .selectOption({ label: marker });
  await page.goto("/rooms");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  dialog = page.getByRole("dialog");
  await dialog
    .getByRole("combobox", { name: "Properties", exact: true })
    .selectOption({ label: marker });
  await dialog.getByLabel("Room number", { exact: true }).fill(marker);
  await dialog.getByLabel("Monthly rent", { exact: true }).fill("1000000");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.goto("/tenants");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Rooms", { exact: true })
    .selectOption({ label: marker });
  await dialog.getByLabel("Full name", { exact: true }).fill(marker);
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.goto("/billing");
  await page
    .getByRole("button", { name: "Generate invoice", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Water current", { exact: true }).fill("10");
  await dialog.getByLabel("Electricity current", { exact: true }).fill("10");
  await dialog
    .getByRole("button", { name: "Generate invoice", exact: true })
    .click();
  await expect(dialog).toBeHidden();
  const invoice = page.getByRole("row").filter({ hasText: marker }).first();
  await invoice
    .getByRole("button", { name: "Record payment", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Amount", { exact: true }).fill("500000");
  await dialog
    .getByRole("button", { name: "Record payment", exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await expect(invoice).toContainText("Partial");
  await page.goto("/payments");
  await page
    .getByRole("button", { name: "Receipt", exact: true })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toContainText("ໃບຮັບເງິນ");
  await expect(page.getByRole("dialog")).toContainText("500,000");
});
