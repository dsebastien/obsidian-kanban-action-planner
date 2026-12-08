import eslint from '@eslint/js'
import tseslint from 'typescript-eslint'
import eslintConfigPrettier from 'eslint-config-prettier'
import globals from 'globals'
import obsidianmd from 'eslint-plugin-obsidianmd'
// Passing `brands` REPLACES the plugin's default list rather than extending it
// (see sentenceCaseUtil.js: `options?.brands ?? DEFAULT_BRANDS`). Listing only
// this plugin's own names would therefore silently strip "Obsidian", "Git",
// "Markdown", "GitHub", "Windows" and every other default — and the
// community catalog reviewer, which runs the plugin's own ruleset, would keep
// enforcing every one of them. The loss shows up as findings you never see
// locally, not as findings that go away.
// Deep path because the package exports only its default plugin object; it is
// pinned exactly, and a break here is a loud module-resolution error, never a
// silent shrinking of the list.
import { DEFAULT_BRANDS } from 'eslint-plugin-obsidianmd/dist/lib/rules/ui/brands.js'
// `acronyms` REPLACES DEFAULT_ACRONYMS the same way, so it is spread too.
import { DEFAULT_ACRONYMS } from 'eslint-plugin-obsidianmd/dist/lib/rules/ui/acronyms.js'
// The preset's own reading of manifest.json. Since 0.5.x the preset keeps
// obsidianmd/no-nodejs-modules at warn for every plugin and the rule itself
// reads isDesktopOnly, so the preset's severity no longer says whether the
// plugin is desktop-only. Same deep-path reasoning as DEFAULT_BRANDS.
import { isManifestDesktopOnly } from 'eslint-plugin-obsidianmd/dist/lib/manifest.js'
import { defineConfig } from 'eslint/config'

// eslint-plugin-obsidianmd 0.4.x lowered these rules from error to warn in its
// recommended preset. --max-warnings 0 would still fail on them, but the rule
// floor (rules-baseline.json) guards the RESOLVED severity, and a warn is one
// config edit away from being ignored. Keep them at error, with the preset's
// own options, so upgrading the plugin never weakens the floor.
const PRESET_WARNINGS_KEPT_AT_ERROR = [
    'no-undef',
    'no-implicit-globals',
    'no-restricted-globals',
    '@typescript-eslint/no-unused-expressions',
    // Carries moment, the one restricted import the core rule cannot hold
    // (it needs allowTypeImports); at warn, a value import of moment would
    // sit below the floor.
    '@typescript-eslint/no-restricted-imports',
    '@microsoft/sdl/no-document-write',
    '@microsoft/sdl/no-inner-html',
    'import/no-extraneous-dependencies',
    'obsidianmd/commands/no-command-in-command-id',
    'obsidianmd/commands/no-command-in-command-name',
    'obsidianmd/commands/no-default-hotkeys',
    'obsidianmd/commands/no-plugin-id-in-command-id',
    'obsidianmd/commands/no-plugin-name-in-command-name',
    'obsidianmd/vault/iterate',
    'obsidianmd/hardcoded-config-path',
    'obsidianmd/no-tfile-tfolder-cast',
    'obsidianmd/object-assign',
    'obsidianmd/prefer-abstract-input-suggest',
    'obsidianmd/validate-manifest',
    'obsidianmd/validate-license'
] as const

/** The obsidianmd preset's own entry for a rule, or undefined. */
const presetEntry = (rule: string): unknown => {
    let entry: unknown
    for (const config of obsidianmd.configs['recommended']) {
        const value = (config as { rules?: Record<string, unknown> }).rules?.[rule]
        if (value !== undefined) {
            entry = value
        }
    }
    return entry
}

/** Severity names, which are never meaningful as a rule's options. */
const SEVERITY_NAMES: readonly unknown[] = ['off', 'warn', 'error']

/**
 * The preset's rules raised to error with their options intact. A rule the
 * preset stops configuring is skipped rather than thrown on: this config also
 * loads in the community catalog reviewer's environment, where a throw fails
 * the whole review. rules:check reports the vanished rule instead.
 *
 * Severity strings are dropped from the options: the 0.4.x preset lists a
 * stray 'warn' among no-restricted-globals' entries, which copied as-is
 * restricts a global named `warn`.
 */
const keptAtError = Object.fromEntries(
    PRESET_WARNINGS_KEPT_AT_ERROR.flatMap((rule): [string, unknown][] => {
        const entry = presetEntry(rule)
        if (entry === undefined) {
            return []
        }
        if (!Array.isArray(entry)) {
            return [[rule, 'error']]
        }
        const options = (entry.slice(1) as unknown[]).filter(
            (option) => !SEVERITY_NAMES.includes(option)
        )
        return [[rule, ['error', ...options]]]
    })
)

/**
 * The preset's restricted-import list for the core rule. Entries that rely
 * on allowTypeImports (moment) stay with the @typescript-eslint variant only:
 * the core rule has no such option, so it would report the type-only import
 * the message itself recommends.
 */
const coreRestrictedImports = (): unknown[] => {
    const entry = presetEntry('@typescript-eslint/no-restricted-imports')
    const paths: unknown[] = Array.isArray(entry) ? (entry.slice(1) as unknown[]) : []
    return paths.filter(
        (path) =>
            !SEVERITY_NAMES.includes(path) &&
            !(typeof path === 'object' && path !== null && 'allowTypeImports' in path)
    )
}

export default defineConfig([
    // JS and TS only. eslint-plugin-obsidianmd 0.5.x reads manifest.json,
    // package.json and LICENSE with their own languages, and a core rule
    // such as no-irregular-whitespace throws on a source it cannot walk.
    {
        files: ['**/*.{ts,cts,mts,tsx,js,cjs,mjs,jsx}'],
        extends: [eslint.configs.recommended, ...tseslint.configs.recommended]
    },
    ...obsidianmd.configs['recommended'],
    eslintConfigPrettier,
    {
        ignores: [
            '**/dist/**',
            '**/node_modules/**',
            'scripts/**',
            '.cz-config.cjs',
            'prettier.config.cjs',
            'package.json'
        ]
    },
    {
        files: ['**/*.{js,mjs,cjs,ts}'],
        languageOptions: {
            globals: {
                ...globals.node,
                ...globals.browser,
                // Obsidian global functions
                createDiv: 'readonly',
                createEl: 'readonly',
                createSpan: 'readonly',
                createFragment: 'readonly',
                // Obsidian popout-window-aware globals
                activeWindow: 'readonly',
                activeDocument: 'readonly'
            },
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname
            }
        },
        rules: {
            '@typescript-eslint/no-require-imports': 'error',
            // The community-plugin reviewer treats both the rule violation
            // and any `eslint-disable @typescript-eslint/no-explicit-any` as
            // an ERROR that blocks the scorecard. Catch locally as error,
            // not warn. See AGENTS.md "Community catalog review".
            '@typescript-eslint/no-explicit-any': 'error',
            '@typescript-eslint/no-unused-vars': [
                'error',
                { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }
            ],
            // Nothing is switched off here: fix the finding, or scope a
            // reasoned exemption to the one file that needs it and let the
            // rule floor (rules-baseline.json) show it in review.
            '@typescript-eslint/ban-ts-comment': 'error',
            // Also reports Obsidian API deprecations. A replacement API may be
            // newer than minAppVersion: check before swapping, and raise the
            // floor (versions.json records it) only if the plugin needs it.
            '@typescript-eslint/no-deprecated': 'error',
            '@typescript-eslint/no-unsafe-call': 'error',
            '@typescript-eslint/no-unsafe-member-access': 'error',
            '@typescript-eslint/no-unsafe-assignment': 'error',
            '@typescript-eslint/no-unsafe-enum-comparison': 'error',
            // The preset switches both off; the core variant stays off only
            // because @typescript-eslint/require-await replaces it.
            '@typescript-eslint/require-await': 'error',
            'prefer-const': 'error',
            'no-prototype-builtins': 'error',
            'no-alert': 'error',
            ...keptAtError,
            // keptAtError copies the preset's options, and 0.4.x allows short
            // circuits and ternaries as statements. Before the upgrade both
            // were errors; keep them errors.
            '@typescript-eslint/no-unused-expressions': [
                'error',
                { allowShortCircuit: false, allowTernary: false, allowTaggedTemplates: false }
            ],
            // 0.4.x switched these three off in favour of replacements, which
            // stay on: no-console -> obsidianmd/rule-custom-message,
            // no-restricted-imports -> @typescript-eslint/no-restricted-imports,
            // import/no-nodejs-modules -> obsidianmd/no-nodejs-modules. The
            // originals stay on too, so the floor never records an `off`.
            'no-console': ['error', { allow: ['warn', 'error', 'debug'] }],
            'no-restricted-imports': ['error', ...coreRestrictedImports()],
            // Mobile safety, so it follows the preset's own reading of the
            // manifest: a desktop-only plugin (isDesktopOnly) may import Node
            // modules, and obsidianmd/no-nodejs-modules reports nothing for
            // it. Every other plugin gets the core rule at error.
            'import/no-nodejs-modules': isManifestDesktopOnly() ? 'off' : 'error',
            // 0.5.x switched these two off for TS files in favour of
            // replacements, which stay on: no-implied-eval ->
            // @typescript-eslint/no-implied-eval, and
            // @typescript-eslint/no-misused-promises ->
            // obsidianmd/no-misused-promises. The originals stay on too, so
            // the floor never records an `off`.
            'no-implied-eval': 'error',
            '@typescript-eslint/no-misused-promises': 'error',
            // The preset ships these two off; nothing here gets switched off.
            'no-new-func': 'error',
            'obsidianmd/prefer-active-doc': 'error',
            // Never disable obsidianmd/* rules here: the community catalog
            // reviewer runs its own ruleset against the git archive, so a
            // local disable only hides the finding until submission.
            // Brand names are the supported escape hatch for sentence-case.
            // Sentence case is a community-review requirement, so the rule is an
            // ERROR here rather than off. The catalog reviewer runs its OWN
            // ruleset against the source archive, so switching it off locally
            // suppresses nothing on their side. `brands` and `acronyms` REPLACE
            // the plugin's default lists, so both spread the defaults first
            // (see the imports) and add only what the defaults lack;
            // `ignoreRegex` entries are anchored to the exact literals they
            // exempt.
            'obsidianmd/ui/sentence-case': [
                'error',
                {
                    enforceCamelCaseLower: true,
                    brands: [
                        ...DEFAULT_BRANDS,
                        // Funding link, not among the defaults
                        'GitHub Sponsors',
                        // Obsidian features and plugins this copy names
                        'Base',
                        'Bases',
                        'Canvas',
                        'Dataview',
                        'TaskNotes',
                        // The companion plugin whose note types this one reads
                        'Starter Kit',
                        // Community this plugin's support CTAs link to
                        'Knowii'
                    ],
                    // Tokens that must keep their exact casing wherever they
                    // appear: the defaults (API, URL, UI, ID, ...) plus this
                    // plugin's own vocabulary.
                    acronyms: [...DEFAULT_ACRONYMS, 'WBS', 'GTD', 'WIP', 'TBD'],
                    ignoreRegex: [
                        // Author credit / handle — proper noun
                        '^@dSebastien$',
                        '^Sébastien Dubois \\(@dSebastien\\)$',
                        // Keyboard hints: the key names keep their own casing
                        '^Exit column triage \\(Esc\\)$',
                        '^Exit focus \\(Esc\\)$',
                        '^Open note \\(O\\)$',
                        '^Mark done and advance \\(D\\)$',
                        '^Keep here and advance \\(↓ or Space\\)$',
                        '^Enter saves \\(empty clears\\), Esc cancels$',
                        // Hint bars: "·" separates one key hint from the
                        // next, but the rule reads the bar as one sentence
                        // and wants every key name after the first lowercased
                        '^1-9 status · ← / → move · ↓ keep · ↑ back · Esc exit · O open · or drag the card$',
                        '^Esc exit · → next · D done · T timer · O open$',
                        '^→ next · ← skip · ↑↓ priority · ⇧↑/⇧↓ top/bottom · 1-9 status · O open \\(Ctrl/Cmd: new tab\\) · or drag the card$',
                        // Navigation label with a chevron
                        '^‹ Back$',
                        // The rule reads "e.g." as a sentence end and wants the
                        // example capitalised; these are literal example values
                        '^Frontmatter property name \\(e\\.g\\. priority, urgency, effort\\)\\.$',
                        '^Values that count as unset \\(e\\.g\\. TBD, No Target\\), beyond empty/invalid\\.$',
                        // Literal tags, lowercase by definition
                        '^#task, #action$',
                        // Multi-line placeholders showing sample status and
                        // priority VALUES: each line is a value the user
                        // types verbatim, not a sentence
                        '^10 Todo\\n20 In progress\\n30 Done$',
                        '^80 - Done\\n60 - Completed$',
                        '^10 - Top\\n20 - High\\n…$',
                        // Query-language placeholder: the operators and the
                        // sample values are syntax, not prose
                        '^Filter… e\\.g\\. book parent:"PKM" status:active OR overdue$',
                        // Quote UI paths the user should follow, so the labels
                        // keep the casing they actually have on screen
                        '^No archive folder configured for this note type\\. Set one in Configure board → Archiving\\.$',
                        '^Default grouping for boards of this type \\(note type or a property value\\)\\. A single board can override this in Configure view → Swimlanes\\.$',
                        // "(incl. nested)" — the rule reads the abbreviation's
                        // period as a sentence end and wants "Nested"
                        '^A note is this type when any rule matches — by tag \\(incl\\. nested\\), folder \\(and subfolders\\), or a regular expression on the note path\\.$',
                        // Same "e.g." parse on these two placeholders
                        '^Property \\(e\\.g\\. progress\\)$',
                        '^Tag \\(e\\.g\\. done\\)$'
                    ]
                }
            ]
        }
    },
    // Since 0.5.x these two rules run on manifest.json and LICENSE alone, at
    // warn, in the preset's own file-scoped blocks; the JS and TS block above
    // cannot reach those files. Kept at error here, as before the upgrade.
    // The rule floor reads src/**/*.ts only, so it cannot guard these two.
    {
        files: ['manifest.json'],
        rules: { 'obsidianmd/validate-manifest': 'error' }
    },
    {
        files: ['LICENSE', 'LICENSE.md', 'LICENSE.txt'],
        rules: { 'obsidianmd/validate-license': 'error' }
    }
])
