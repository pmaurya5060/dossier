import type { JSONContent } from "@tiptap/core";

export interface DocumentTemplate {
  id: string;
  label: string;
  imageUrl: string;
  content: JSONContent;
}

const paragraph = (text?: string): JSONContent =>
  text
    ? { type: "paragraph", content: [{ type: "text", text }] }
    : { type: "paragraph" };

const heading = (text: string, level: 1 | 2): JSONContent => ({
  type: "heading",
  attrs: { level },
  content: [{ type: "text", text }],
});

const bulletList = (...items: string[]): JSONContent => ({
  type: "bulletList",
  content: items.map((text) => ({
    type: "listItem",
    content: [paragraph(text)],
  })),
});

const documentContent = (...content: JSONContent[]): JSONContent => ({
  type: "doc",
  content,
});

export const blankDocumentTemplate: DocumentTemplate = {
  id: "blank",
  label: "Blank Document",
  imageUrl: "/blank-document.svg",
  content: documentContent(paragraph()),
};

export const templates: DocumentTemplate[] = [
  blankDocumentTemplate,
  {
    id: "software-proposal",
    label: "Software Proposal",
    imageUrl: "/software-proposal.svg",
    content: documentContent(
      heading("SOFTWARE DEVELOPMENT PROPOSAL", 1),
      paragraph("Prepared for"),
      paragraph("Client's name"),
      paragraph("Client's company name"),
      paragraph("Prepared by"),
      paragraph("Your name"),
      paragraph("Your company name"),
    ),
  },
  {
    id: "project-proposal",
    label: "Project Proposal",
    imageUrl: "/project-proposal.svg",
    content: documentContent(
      heading("Project Name", 1),
      paragraph("09.04.20XX"),
      paragraph("Your Name"),
      paragraph("Your Company"),
      paragraph("123 Your Street"),
      paragraph("Your City, ST 12345"),
    ),
  },
  {
    id: "business-letter",
    label: "Business Letter",
    imageUrl: "/business-letter.svg",
    content: documentContent(
      heading("YOUR COMPANY", 1),
      paragraph("123 YOUR STREET"),
      paragraph("YOUR CITY, ST 12345"),
      paragraph("(123) 456-7890"),
      paragraph("MYEMAIL@EXAMPLE.COM"),
      paragraph("September 24, 20XX"),
      paragraph("Dear Ms. Reader,"),
      paragraph("Thank you for your interest in our services."),
      paragraph("We are pleased to provide you with our latest product offerings."),
      paragraph("Our team has extensive experience in business solutions."),
      paragraph("We look forward to discussing this opportunity further."),
      paragraph("Please contact us if you have any questions."),
      paragraph("Sincerely,"),
      paragraph("YOUR NAME"),
    ),
  },
  {
    id: "resume",
    label: "Resume",
    imageUrl: "/resume.svg",
    content: documentContent(
      paragraph("Hello,"),
      heading("I'm Your Name", 1),
      paragraph("123 YOUR STREET"),
      paragraph("YOUR CITY, ST 12345"),
      paragraph("TEL: 555.555.5555"),
      paragraph("YOU.REPLY@EXAMPLE.COM"),
      heading("Skills", 2),
      paragraph("Skills description here. Core competencies and key abilities."),
      heading("Experience", 2),
      paragraph("MONTH 20XX - MONTH 20YY"),
      paragraph("Company Name, Location - Job Title"),
      bulletList("Key responsibility or achievement"),
      heading("Education", 2),
      paragraph("College Name, Location - Degree"),
      heading("Awards", 2),
      paragraph("Notable achievement or recognition."),
    ),
  },
  {
    id: "cover-letter",
    label: "Cover Letter",
    imageUrl: "/cover-letter.svg",
    content: documentContent(
      heading("Your Name", 1),
      paragraph("123 Your Street"),
      paragraph("Your City, ST 12345"),
      paragraph("phone: (555) 555-5555"),
      paragraph("email: your.email@example.com"),
      paragraph("September 24, 2024"),
      paragraph("Hiring Manager"),
      paragraph("Company Name"),
      paragraph("123 Company Street"),
      paragraph("Company City, ST 12345"),
      paragraph("Dear Hiring Manager,"),
      paragraph("I am writing to apply for the [Position Title] role at [Company Name]."),
      paragraph("My experience in [relevant experience] has prepared me to contribute to your team."),
      paragraph("I would welcome the opportunity to discuss how my skills align with this position."),
      paragraph("Sincerely,"),
      paragraph("Your Name"),
    ),
  },
  {
    id: "letter",
    label: "Letter",
    imageUrl: "/letter.svg",
    content: documentContent(
      heading("Your Band", 1),
      paragraph("September 24, 20XX"),
      heading("Hello fan,", 2),
      heading("First, a big thank you!", 2),
      paragraph("Thanks for being such an amazing supporter of our music."),
      paragraph("We're excited to announce our new album is coming soon."),
      paragraph("You'll be the first to hear our latest singles."),
      paragraph("We're planning something special for our loyal fans."),
      paragraph("Stay tuned for exclusive content and updates."),
      paragraph("Can't wait to see you at our next show."),
      paragraph("Lots of love,"),
      paragraph("Your Name"),
    ),
  },
];
