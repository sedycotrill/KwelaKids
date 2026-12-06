import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();

function replaceOnce(source, before, after, description) {
  if (source.includes(after)) return source;

  const first = source.indexOf(before);
  if (first === -1) {
    throw new Error(`Could not find the expected code for: ${description}`);
  }
  if (source.indexOf(before, first + before.length) !== -1) {
    throw new Error(`Found more than one matching location for: ${description}`);
  }

  return source.slice(0, first) + after + source.slice(first + before.length);
}

function transformSource(source, transforms, relativePath) {
  let updated = source.replace(/\r\n/g, "\n");
  for (const transform of transforms) {
    updated = replaceOnce(
      updated,
      transform.before,
      transform.after,
      `${relativePath}: ${transform.description}`
    );
  }
  return updated;
}

const soundImport =
  'import { playAlphabetSound } from "../../../lib/alphabetSoundEffects";';
const supabaseImport = 'import { supabase } from "../../../lib/supabase";';

const answerBefore = "      setIsCorrect(option === currentQuestion.answer);";
const answerAfter = [
  "      const answerIsCorrect = option === currentQuestion.answer;",
  "      setIsCorrect(answerIsCorrect);",
  '      playAlphabetSound(answerIsCorrect ? "correct" : "incorrect");',
].join("\n");

const tasks = [
  {
    file: "src/pages/logged-in/alphabet/alphabettutorial.tsx",
    transforms: [
      {
        before: `${supabaseImport}\n`,
        after: `${supabaseImport}\n${soundImport}\n`,
        description: "sound helper import",
      },
      {
        before: answerBefore,
        after: answerAfter,
        description: "saved Part 1 answer feedback",
      },
    ],
  },
  {
    file: "src/pages/logged-in/alphabet/alphabettutorial2.tsx",
    transforms: [
      {
        before: `${supabaseImport}\n`,
        after: `${supabaseImport}\n${soundImport}\n`,
        description: "sound helper import",
      },
      {
        before: answerBefore,
        after: answerAfter,
        description: "saved Part 2 answer feedback",
      },
    ],
  },
  {
    file: "src/pages/logged-in/alphabet/alphabetchampionship.tsx",
    transforms: [
      {
        before: `${supabaseImport}\n`,
        after: `${supabaseImport}\n${soundImport}\n`,
        description: "sound helper import",
      },
      {
        before: "      setShowFeedback(true);",
        after: [
          "      setShowFeedback(true);",
          '      playAlphabetSound(isCorrect ? "correct" : "incorrect");',
        ].join("\n"),
        description: "saved Championship answer feedback",
      },
    ],
  },
  {
    file: "src/pages/logged-in/alphabet/alphabetcomplete.tsx",
    transforms: [
      {
        before: 'import { useEffect, useState } from "react";',
        after: 'import { useEffect, useRef, useState } from "react";',
        description: "completion sound ref import",
      },
      {
        before: `${supabaseImport}\n`,
        after: `${supabaseImport}\n${soundImport}\n`,
        description: "sound helper import",
      },
      {
        before: '  const [error, setError] = useState<string | null>(null);',
        after: [
          '  const [error, setError] = useState<string | null>(null);',
          '  const completionSoundAttemptRef = useRef<string | null>(null);',
        ].join("\n"),
        description: "once-per-attempt ref",
      },
      {
        before: "  const passed = percentage >= PASSING_PERCENTAGE;",
        after: [
          "  const passed = percentage >= PASSING_PERCENTAGE;",
          "",
          "  // Play once for this completed attempt, regardless of pass/fail.",
          "  // sessionStorage also prevents a refresh from replaying the same attempt.",
          "  const completedAttemptId = attempt?.id ?? null;",
          "",
          "  useEffect(() => {",
          "    if (loading || !completedAttemptId || !user?.id) return;",
          "    if (completionSoundAttemptRef.current === completedAttemptId) return;",
          "",
          "    completionSoundAttemptRef.current = completedAttemptId;",
          "    const storageKey = `kwelakids:alphabet-complete-sfx:${user.id}:${completedAttemptId}`;",
          "",
          "    try {",
          '      if (sessionStorage.getItem(storageKey) === "played") return;',
          '      sessionStorage.setItem(storageKey, "played");',
          "    } catch (storageError) {",
          '      console.warn("Unable to record Alphabet completion sound:", storageError);',
          "    }",
          "",
          '    playAlphabetSound("complete");',
          "  }, [completedAttemptId, loading, user?.id]);",
        ].join("\n"),
        description: "once-per-attempt completion sound",
      },
    ],
  },
];

try {
  // Read and transform every target in memory before writing any file.
  const prepared = await Promise.all(
    tasks.map(async ({ file, transforms }) => {
      const absolutePath = path.join(root, file);
      const original = await readFile(absolutePath, "utf8");
      const eol = original.includes("\r\n") ? "\r\n" : "\n";
      const normalizedOriginal = original.replace(/\r\n/g, "\n");
      const updated = transformSource(normalizedOriginal, transforms, file);
      return { absolutePath, file, eol, original: normalizedOriginal, updated };
    })
  );

  // No writes happen unless all four source files passed every check.
  for (const item of prepared) {
    if (item.updated === item.original) {
      console.log(`Already updated ${item.file}`);
      continue;
    }

    await writeFile(item.absolutePath, item.updated.replace(/\n/g, item.eol), "utf8");
    console.log(`Updated ${item.file}`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
