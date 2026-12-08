import { describe, expect, it } from 'bun:test'
import { TFolder } from 'obsidian'
import type { App } from 'obsidian'
import {
    TEMPLATER_LOCAL_SETTINGS_KEY,
    autoTemplatePathFor,
    templaterCreationMatching
} from './templater.service'
import type { TemplaterSettingsLike } from './templater.service'

const folderAt = (path: string): TFolder => Object.assign(new TFolder(), { path })

/**
 * An App double with Templater installed. `folderTemplates` maps a folder path
 * to its template; `local` is what `loadLocalStorage` returns for Templater.
 */
function appWith(
    settings: TemplaterSettingsLike,
    local: unknown,
    folderTemplates: Record<string, string> = {}
): App & { folderCalls: Array<[string, string | undefined]> } {
    const folderCalls: Array<[string, string | undefined]> = []
    const app: unknown = {
        folderCalls,
        loadLocalStorage: (key: string): unknown =>
            key === TEMPLATER_LOCAL_SETTINGS_KEY ? local : null,
        vault: {
            getFolderByPath: (path: string): TFolder => folderAt(path),
            getRoot: (): TFolder => folderAt('/')
        },
        plugins: {
            plugins: {
                'templater-obsidian': {
                    settings,
                    templater: {
                        write_template_to_file: (): Promise<void> => Promise.resolve(),
                        get_new_file_template_for_folder: (
                            folder: TFolder,
                            extension?: string
                        ): string | undefined => {
                            folderCalls.push([folder.path, extension])
                            return folderTemplates[folder.path]
                        }
                    }
                }
            }
        }
    }
    return app as App & { folderCalls: Array<[string, string | undefined]> }
}

describe('templaterCreationMatching', () => {
    it('reads the data version 1 switches', () => {
        expect(
            templaterCreationMatching(
                {
                    trigger_on_file_creation: true,
                    enable_folder_templates: true,
                    enable_file_templates: true
                },
                null
            )
        ).toEqual({ folder: true, regex: true })
        expect(
            templaterCreationMatching(
                { trigger_on_file_creation: true, enable_file_templates: true },
                null
            )
        ).toEqual({ folder: false, regex: true })
        expect(
            templaterCreationMatching(
                { trigger_on_file_creation: false, enable_folder_templates: true },
                { trigger_on_file_creation: true }
            )
        ).toBeNull()
    })

    it('reads the data version 2 mode and the local trigger switch (issue #238)', () => {
        const on = { trigger_on_file_creation: true }
        expect(templaterCreationMatching({ trigger_on_file_creation_mode: 'folder' }, on)).toEqual({
            folder: true,
            regex: false
        })
        expect(templaterCreationMatching({ trigger_on_file_creation_mode: 'regex' }, on)).toEqual({
            folder: false,
            regex: true
        })
        expect(templaterCreationMatching({ trigger_on_file_creation_mode: 'none' }, on)).toBeNull()
        // The trigger is off on this device.
        expect(
            templaterCreationMatching({ trigger_on_file_creation_mode: 'folder' }, null)
        ).toBeNull()
        expect(
            templaterCreationMatching(
                { trigger_on_file_creation_mode: 'folder' },
                { trigger_on_file_creation: false }
            )
        ).toBeNull()
    })

    it('ignores the old switches once the mode exists', () => {
        expect(
            templaterCreationMatching(
                {
                    trigger_on_file_creation_mode: 'none',
                    trigger_on_file_creation: true,
                    enable_folder_templates: true
                },
                { trigger_on_file_creation: true }
            )
        ).toBeNull()
    })

    it('returns null without settings', () => {
        expect(templaterCreationMatching(undefined, null)).toBeNull()
    })
})

describe('autoTemplatePathFor', () => {
    it('finds the folder template with Templater 2.27 settings (issue #238)', () => {
        const app = appWith(
            { trigger_on_file_creation_mode: 'folder', templates_folder: 'templates' },
            { trigger_on_file_creation: true },
            { 'PLANNER/tasks': 'templates/Task template.md' }
        )
        expect(autoTemplatePathFor(app, 'PLANNER/tasks/new task.md')).toBe(
            'templates/Task template.md'
        )
        expect(app.folderCalls).toEqual([['PLANNER/tasks', 'md']])
    })

    it('finds nothing when the trigger is off on this device', () => {
        const app = appWith(
            { trigger_on_file_creation_mode: 'folder' },
            { trigger_on_file_creation: false },
            { 'PLANNER/tasks': 'templates/Task template.md' }
        )
        expect(autoTemplatePathFor(app, 'PLANNER/tasks/new task.md')).toBeNull()
    })

    it('uses only the regex templates in regex mode', () => {
        const app = appWith(
            {
                trigger_on_file_creation_mode: 'regex',
                file_templates: [{ regex: '^PLANNER/', template: 'templates/Regex.md' }]
            },
            { trigger_on_file_creation: true },
            { 'PLANNER/tasks': 'templates/Task template.md' }
        )
        expect(autoTemplatePathFor(app, 'PLANNER/tasks/new task.md')).toBe('templates/Regex.md')
        expect(app.folderCalls).toEqual([])
    })

    it('keeps working with the data version 1 settings', () => {
        const app = appWith(
            { trigger_on_file_creation: true, enable_folder_templates: true },
            null,
            { 'PLANNER/tasks': 'templates/Task template.md' }
        )
        expect(autoTemplatePathFor(app, 'PLANNER/tasks/new task.md')).toBe(
            'templates/Task template.md'
        )
    })

    it('skips notes in the templates folder', () => {
        const app = appWith(
            { trigger_on_file_creation_mode: 'folder', templates_folder: 'templates' },
            { trigger_on_file_creation: true },
            { templates: 'templates/Task template.md' }
        )
        expect(autoTemplatePathFor(app, 'templates/new.md')).toBeNull()
    })
})
