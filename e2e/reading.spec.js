import { expect, test } from "@playwright/test";

const company = "./?entity=issuer:sec-cik-0001045810&depth=1";
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    localStorage.setItem("ai-chaingraph-disclaimer", "ack");
    localStorage.setItem("ai-chaingraph-locale", "zh");
  });
});

test("overview has readable nodes, keyboard access, optional edges and a collapsible sidebar", async ({ page }) => {
  await page.goto("./");
  const nodes = page.locator(".txChainNode");
  await expect(nodes).toHaveCount(12);
  await expect.poll(() => nodes.evaluateAll(elements => elements.every(el => {
    const rect = el.getBoundingClientRect();
    const canvas = el.closest(".react-flow").getBoundingClientRect();
    return rect.width > 170 && rect.left >= canvas.left && rect.right <= canvas.right &&
      rect.top >= canvas.top && rect.bottom <= canvas.bottom;
  }))).toBe(true);
  const links = page.locator(".txOverviewEdge");
  // Horizontal SVG paths have zero bounding-box height even when stroked.
  await expect.poll(() => links.locator(".react-flow__edge-path").evaluateAll(paths =>
    paths.length > 0 && paths.every(path => path.getTotalLength() > 0 && getComputedStyle(path).stroke !== "none")
  )).toBe(true);
  const initial = await links.count();
  await page.getByRole("button", { name: "全部连线" }).click();
  await expect.poll(() => links.count()).toBeGreaterThan(initial);
  await expect(page).toHaveURL(/links=all/);
  await page.getByRole("button", { name: "收起侧栏" }).click();
  await expect(page.locator(".txSidebar")).toBeHidden();
  await page.getByRole("button", { name: "展开侧栏" }).click();
  await expect(page.locator(".txSidebar")).toBeVisible();
  const chip = nodes.filter({ hasText: "AI芯片与IP" });
  await page.getByRole("button", { name: "全部连线" }).focus();
  await page.keyboard.press("Tab");
  await expect(nodes.first()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(chip).toBeFocused();
  await expect(page.locator(".txChainNode .isDim").first()).toBeVisible();
  await chip.press("Enter");
  await expect(page.locator(".txScopeDirectory")).toBeVisible();
});

test("branch and evidence navigation restore the selected graph across screen sizes", async ({ page }) => {
  await page.goto(company);
  const branch = page.getByLabel("定位分支");
  await branch.selectOption({ index: 6 });
  await expect(page).toHaveURL(/branch=/);
  const id = new URL(page.url()).searchParams.get("branch");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.locator(`.txFlowNode[data-id="${id}"]`)).toBeInViewport();
  await page.getByRole("button", { name: "收起详情" }).click();
  await expect(page.locator(".txDetailActions")).toBeHidden();
  await page.getByRole("button", { name: "展开详情" }).click();
  await expect(page.locator(".txDetailActions")).toBeVisible();
  await page.getByRole("button", { name: "全部连线" }).click();
  await expect.poll(() => page.locator(".txFlowNode").count()).toBeGreaterThan(10);
  await page.getByRole("button", { name: "聚焦", exact: true }).click();
  await expect.poll(() => page.locator(".txFlowNode").count()).toBeLessThan(10);
});

test("a long path starts at the origin and steps through its evidence without losing the query", async ({ page }) => {
  await page.goto("./?entity=component:hbm&pathStart=component:hbm&pathTarget=product:foundation_models");
  await expect(page.locator('.txFlowNode[data-id="component:hbm"]')).toBeInViewport();
  const steps = page.locator(".txPathSteps");
  await steps.getByText(/逐段证据/).click();
  await expect(page.locator(".txEvidenceSection")).toBeVisible();
  const first = page.url();
  await steps.getByTitle("下一段").click();
  await expect(steps).toContainText("2/");
  await expect(page.locator(".txFlowEdge.isSelected")).toHaveCount(1);
  await steps.getByTitle("上一段").click();
  await expect(page).toHaveURL(first);
});

test("business jump, grouped evidence and manual share fallback restore a selected edge on mobile", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await page.goto(company + "&network=1");
  const jump = page.getByLabel("直达", { exact: true });
  const ibm = await jump.locator("option").filter({ hasText: "国际商业机器" }).first().innerText();
  await jump.selectOption({ label: ibm });
  const panel = page.locator(".txSelectedDisclosure");
  await expect(panel).toContainText("国际商业机器");
  await expect.poll(() => panel.locator("h4").count()).toBeGreaterThan(1);
  await expect(page.locator(".txFlowNode .isLit")).toHaveCount(2);
  await page.getByRole("button", { name: "复制当前研究链接" }).click();
  const link = await page.getByRole("dialog").getByRole("textbox").inputValue();
  expect(new URL(link).searchParams.get("relation")).toBeTruthy();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(link);
  await page.reload();
  await expect(panel).toContainText("国际商业机器");
  await expect(page.locator(".txFlowEdge.isSelected")).toHaveCount(1);
  await expect(page.locator(".txFlowNode .isLit")).toHaveCount(2);
});
