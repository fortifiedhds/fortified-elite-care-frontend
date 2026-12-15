import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useMobileCardStack } from "../../src/shared/hooks/useMobileCardStack";

function Stack({ enabled = true }: { enabled?: boolean }) {
  const ref = useMobileCardStack(enabled);
  return (
    <div ref={ref} data-testid="cards" data-height="1022">
      <div data-top="0">
        <article data-height="300">First card</article>
      </div>
      <div data-top="316">
        <article data-height="400">Second card</article>
      </div>
      <div data-top="732">
        <article data-height="250">Third card</article>
      </div>
    </div>
  );
}

function environment(initialMatches = true) {
  const changes = new Set<() => void>();
  const media = {
    matches: initialMatches,
    addEventListener: vi.fn((_: string, callback: () => void) =>
      changes.add(callback),
    ),
    removeEventListener: vi.fn((_: string, callback: () => void) =>
      changes.delete(callback),
    ),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => media),
  );
  let resized: () => void = () => {};
  const observe = vi.fn(),
    disconnect = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe = observe;
      disconnect = disconnect;
    },
  );
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const top = Number(this.dataset.top || 0);
      const height = Number(this.dataset.height || 0);
      return { top, bottom: top + height, height } as DOMRect;
    },
  );
  return {
    observe,
    disconnect,
    media,
    resize: () => act(() => resized()),
    match: (matches: boolean) =>
      act(() => {
        media.matches = matches;
        changes.forEach((callback) => callback());
      }),
  };
}

afterEach(() => vi.unstubAllGlobals());

it("keeps every card in reading order and adjusts the visible portion when content grows", () => {
  const env = environment();
  render(<Stack />);
  const group = screen.getByTestId("cards");
  const slots = Array.from(group.children) as HTMLElement[];
  const cards = Array.from(group.querySelectorAll("article"));
  expect(group.dataset.stackReady).toBe("true");
  expect(cards.map((card) => card.textContent)).toEqual([
    "First card",
    "Second card",
    "Third card",
  ]);
  expect(
    slots.map((slot) => slot.style.getPropertyValue("--stack-offset")),
  ).toEqual(["0px", "120px", "280px"]);
  cards[0].dataset.height = "500";
  env.resize();
  expect(slots[1].style.getPropertyValue("--stack-offset")).toBe("200px");
  expect(group.style.getPropertyValue("--stack-first-height")).toBe("500px");
});

it("returns to normal flow when the viewport or motion preference excludes stacking", () => {
  const env = environment(false);
  render(<Stack />);
  const group = screen.getByTestId("cards");
  expect(group.dataset.stackReady).toBeUndefined();
  expect(env.observe).not.toHaveBeenCalled();
  env.match(true);
  expect(group.dataset.stackReady).toBe("true");
  env.match(false);
  expect(group.dataset.stackReady).toBeUndefined();
  expect(group.style.getPropertyValue("--stack-first-height")).toBe("");
  expect(
    (group.children[1] as HTMLElement).style.getPropertyValue("--stack-offset"),
  ).toBe("");
  expect(window.matchMedia).toHaveBeenCalledWith(
    "(max-width: 740px) and (prefers-reduced-motion: no-preference)",
  );
});

it("preserves just the icon and number strips when the completed step deck leaves its section", () => {
  const env = environment();
  render(<Stack />);
  const group = screen.getByTestId("cards");
  const slots = Array.from(group.children) as HTMLElement[];
  group.querySelectorAll("article").forEach((card) => {
    const header = document.createElement("div");
    header.className = "step-top";
    header.dataset.height = "62";
    card.prepend(header);
  });
  env.resize();
  expect(
    slots.map((slot) => slot.style.getPropertyValue("--stack-offset")),
  ).toEqual(["0px", "70px", "140px"]);
  const exitTops = slots.map(
    (slot) =>
      Number(slot.dataset.top) +
      parseFloat(slot.style.getPropertyValue("--stack-extension")),
  );
  expect(exitTops).toEqual([632, 702, 772]);
});

it("cleans up observers, media listeners and styles when disabled or unmounted", () => {
  const env = environment();
  const page = render(<Stack />);
  const group = screen.getByTestId("cards");
  page.rerender(<Stack enabled={false} />);
  expect(group.dataset.stackReady).toBeUndefined();
  expect(env.disconnect).toHaveBeenCalled();
  expect(env.media.removeEventListener).toHaveBeenCalledWith(
    "change",
    expect.any(Function),
  );
  page.rerender(<Stack />);
  expect(group.dataset.stackReady).toBe("true");
  page.unmount();
  expect(group.dataset.stackReady).toBeUndefined();
});

it("leaves the cards readable when size observation is unavailable", () => {
  environment();
  vi.stubGlobal("ResizeObserver", undefined);
  render(<Stack />);
  expect(screen.getByText("Third card")).toBeTruthy();
  expect(screen.getByTestId("cards").dataset.stackReady).toBeUndefined();
});
