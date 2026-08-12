import { describe, test, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PageSkeleton, SkeletonList, SkeletonChart } from "./Skeleton";

describe("Skeleton components", () => {
  test("PageSkeleton renders an accessible busy region", () => {
    render(<PageSkeleton />);
    expect(screen.getByLabelText("Loading page")).toBeInTheDocument();
  });

  test("SkeletonList renders the requested number of placeholder rows", () => {
    const { container } = render(<SkeletonList count={4} />);
    expect(container.querySelectorAll(".skeleton-list-item")).toHaveLength(4);
  });

  test("SkeletonList defaults to 5 rows when count isn't specified", () => {
    const { container } = render(<SkeletonList />);
    expect(container.querySelectorAll(".skeleton-list-item")).toHaveLength(5);
  });

  test("SkeletonChart renders without crashing", () => {
    const { container } = render(<SkeletonChart />);
    expect(container.firstChild).toBeInTheDocument();
  });
});
