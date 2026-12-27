"use client";

// 3D only works in the browser, so this loads the pop-up map there and skips it on the server.

import dynamic from "next/dynamic";

const StorybookMap3D = dynamic(() => import("./StorybookMap3D"), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-sm italic text-[#6B5137]">Opening the storybook…</p>,
});

export default function StorybookMapLoader(props: React.ComponentProps<typeof StorybookMap3D>) {
  return <StorybookMap3D {...props} />;
}
