"use client";

import type { ReactNode } from "react";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

type ProfileTabsProps = {
  portfolio: ReactNode;
  credits: ReactNode;
  about: ReactNode;
  recommendations: ReactNode;
  defaultTab?: "portfolio" | "credits" | "about" | "recommendations";
};

export default function ProfileTabs({
  portfolio,
  credits,
  about,
  recommendations,
  defaultTab,
}: ProfileTabsProps) {
  return (
    <Tabs defaultValue={defaultTab ?? "portfolio"}>
      <TabsList
        aria-label="Profile sections"
        className="w-full overflow-x-auto border-b border-line"
      >
        <TabsTrigger
          className="shrink-0 data-[state=active]:font-semibold"
          value="portfolio"
        >
          Portfolio
        </TabsTrigger>
        <TabsTrigger
          className="shrink-0 data-[state=active]:font-semibold"
          value="credits"
        >
          Credits
        </TabsTrigger>
        <TabsTrigger
          className="shrink-0 data-[state=active]:font-semibold"
          value="about"
        >
          About
        </TabsTrigger>
        <TabsTrigger
          className="shrink-0 data-[state=active]:font-semibold"
          value="recommendations"
        >
          Recommendations
        </TabsTrigger>
      </TabsList>

      <TabsContent className="mt-6" value="portfolio">
        {portfolio}
      </TabsContent>
      <TabsContent className="mt-6" value="credits">
        {credits}
      </TabsContent>
      <TabsContent className="mt-6" value="about">
        {about}
      </TabsContent>
      <TabsContent className="mt-6" value="recommendations">
        {recommendations}
      </TabsContent>
    </Tabs>
  );
}
