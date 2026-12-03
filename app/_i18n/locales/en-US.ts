import type { LocaleMessages } from "../types";
import { DISPLAY_NAME } from "../../_components/site/identity";

export const enUS: LocaleMessages = {
  home: {
    localeName: "English",
    htmlLang: "en",
    meta: {
      title: DISPLAY_NAME,
      description:
        `The personal website of ${DISPLAY_NAME}, featuring product engineering, AI applications, creative coding, and thoughtful web experiments.`,
    },
    nav: {
      ariaMain: "Main navigation",
      ariaMobile: "Mobile navigation",
      work: "Work",
      about: "About",
      contact: "Contact",
      openMenu: "Open menu",
      closeMenu: "Close menu",
    },
    language: {
      aria: "Switch to Chinese",
      current: "EN",
    },
    contact: {
      email: "work@xiaotongyu.com",
      openEmail: "Open email",
      copyEmail: "Copy email",
      copied: "Copied",
      emailCopied: "Email copied: work@xiaotongyu.com",
      emailCopyFailed:
        "Copy failed. Please copy manually: work@xiaotongyu.com",
    },
    hero: {
      sectionLabel: `About ${DISPLAY_NAME}`,
      title: `I’m ${DISPLAY_NAME}.`,
      subtitle:
        "A software engineer based in Beijing, working across product interfaces, AI workflows, and thoughtful web experiments.",
      primaryCta: "Get in touch",
      secondaryCta: "View work",
    },
    content: {
      kicker:
        "Good software often comes from careful choices, steady iteration, and respect for the details.",
      paragraphs: [
        `I am ${DISPLAY_NAME}. xiaotongyu.com is my personal space on the web—a place for product practice, AI experiments, engineering work, and an ongoing exploration of interface and interaction.`,
        "I like turning early ideas into products people can actually use. From information structure and interaction feedback to maintainable implementation, I try to make each step clear, dependable, and grounded in real tasks.",
        "Recent work includes Mewa, a proactive AI companion and a space for friends; CornAgent, an assistant for search and tool-based tasks; Myrisle, a privacy-first local AI diary; and Petspace, a pet community built around everyday sharing.",
        "In AI applications, I care about how models connect with retrieval, tools, and human review to become workflows people want to return to—not just polished one-off demos.",
      ],
      closing: "New work, experiments, and engineering notes will keep growing here.",
      join: "View selected work",
    },
    work: {
      heading: "Selected work",
      itemAria: "Open project",
      visit: "Visit project",
      filmLabel: "Mewa — proactive AI companion. Product film, 29 seconds, Chinese text with music.",
      filmError: "The film could not be loaded.",
      openFilm: "Open video directly",
      items: [
        {
          title: "Mewa",
          icon: "/work/icons/mewa.svg",
          description:
            "A companion that remembers what matters, brings fresh ideas, and follows through on your goals. Share everyday moments with friends, with AI in the conversation.",
          kind: "Proactive AI · Friends · Shared conversations",
          url: "https://mewa.site/welcome/",
          media: {
            preview: "/work/mewa-preview-en.webp",
            video: "/work/mewa-film-v8.mp4",
          },
        },
        {
          title: "PawShift",
          icon: "/pawshift/art/icon.png",
          description: "Four desktop cats take turns at the keyboard. They type along with you and follow your cursor.",
          kind: "Desktop companion · macOS · Windows",
          url: "/pawshift",
        },
        {
          title: "CornAgent",
          icon: "/work/icons/cornagent.svg",
          description:
            "An AI assistant for conversations, web search, and tasks powered by tools.",
          kind: "AI agent · Web search · Tool use",
          url: "https://cornagent.xiaotongyu.com/chat",
        },
        {
          title: "Myrisle",
          icon: "/work/icons/myrisle.webp",
          description:
            "A private, local-first AI diary designed to keep reflection personal.",
          kind: "iOS · Local AI · Privacy-first",
          url: "https://apps.apple.com/us/app/%E7%A7%81%E5%B1%BF/id6759214981",
        },
        {
          title: "Petspace",
          icon: "/work/icons/petspace.svg",
          description:
            "A friendly web community for sharing the small moments of life with pets.",
          kind: "Web product · Pet community · Daily sharing",
          url: "https://petspace.xiaotongyu.com/",
        },
      ],
    },
    footer: {
      heading: [
        "Turn ideas into products.",
        "Make complexity feel clear.",
        "Build the details to last.",
      ],
      links: "Explore",
      socials: "Elsewhere",
      email: "Email",
    },
    scenes: {
      "analyst-copilot":
        "Let AI carry the repetition and leave judgment and craft to people.",
      "prototype-making":
        "Products take shape when tools, systems, and intent move together.",
      "knowledge-structure":
        "Good software is built one careful layer at a time.",
      "industry-map":
        "Small experiments connect into a digital place I can call my own.",
    },
  },
};
