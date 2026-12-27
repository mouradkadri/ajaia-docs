import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const USERS = [
  { email: "alice@ajaia.test", name: "Alice Martin" },
  { email: "bob@ajaia.test", name: "Bob Chen" },
  { email: "carol@ajaia.test", name: "Carol Diaz" },
];
const PASSWORD = "demo1234";

const welcome = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Welcome to Ajaia Docs" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "This document is owned by Alice and shared with Bob as an " },
        { type: "text", marks: [{ type: "bold" }], text: "editor" },
        { type: "text", text: ". Try " },
        { type: "text", marks: [{ type: "italic" }], text: "formatting" },
        { type: "text", text: ", " },
        { type: "text", marks: [{ type: "underline" }], text: "renaming" },
        { type: "text", text: " and sharing." },
      ],
    },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Things to try" }] },
    {
      type: "bulletList",
      content: [
        "Create a document from the dashboard",
        "Import a .txt, .md or .docx file",
        "Share a document with carol@ajaia.test as a viewer",
      ].map((t) => ({ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: t }] }] })),
    },
  ],
};

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const users = [];
  for (const u of USERS) {
    users.push(
      await prisma.user.upsert({ where: { email: u.email }, update: { name: u.name, passwordHash }, create: { ...u, passwordHash } }),
    );
  }
  const [alice, bob] = users;

  const existing = await prisma.document.findFirst({ where: { ownerId: alice.id, title: "Welcome to Ajaia Docs" } });
  if (!existing) {
    await prisma.document.create({
      data: {
        title: "Welcome to Ajaia Docs",
        content: welcome,
        ownerId: alice.id,
        shares: { create: { userId: bob.id, role: "EDITOR" } },
      },
    });
  }
  console.log(`Seeded ${users.length} users (password: ${PASSWORD})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
