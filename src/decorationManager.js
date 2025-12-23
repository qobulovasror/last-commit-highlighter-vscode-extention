const vscode = require('vscode');

/**
 * Manages VS Code text decorations for highlighting last commit changes
 */
class DecorationManager {
    constructor() {
        this.decorationTypes = {};
        this.activeDecorations = new Map(); // filePath -> decorations
        this.createDecorationTypes();
    }

    /**
     * Create decoration types based on configuration
     */
    createDecorationTypes() {
        this.disposeDecorationTypes();

        const config = vscode.workspace.getConfiguration('lastCommitHighlighter');
        const showInOverviewRuler = config.get('showInOverviewRuler', true);

        // Added lines decoration (green)
        this.decorationTypes.added = vscode.window.createTextEditorDecorationType({
            backgroundColor: config.get('addedLineColor', 'rgba(40, 167, 69, 0.4)'),
            isWholeLine: true,
            overviewRulerColor: showInOverviewRuler ? config.get('gutterIconColorAdded', '#28a745') : undefined,
            overviewRulerLane: showInOverviewRuler ? vscode.OverviewRulerLane.Left : undefined,
            gutterIconPath: this.createGutterIcon(config.get('gutterIconColorAdded', '#28a745')),
            gutterIconSize: 'contain'
        });

        // Modified lines decoration (yellow/orange)
        this.decorationTypes.modified = vscode.window.createTextEditorDecorationType({
            backgroundColor: config.get('modifiedLineColor', 'rgba(255, 193, 7, 0.4)'),
            isWholeLine: true,
            overviewRulerColor: showInOverviewRuler ? config.get('gutterIconColorModified', '#ffc107') : undefined,
            overviewRulerLane: showInOverviewRuler ? vscode.OverviewRulerLane.Left : undefined,
            gutterIconPath: this.createGutterIcon(config.get('gutterIconColorModified', '#ffc107')),
            gutterIconSize: 'contain'
        });

        // Deleted lines indicator (red triangle)
        this.decorationTypes.deleted = vscode.window.createTextEditorDecorationType({
            gutterIconPath: this.createDeletedGutterIcon(config.get('gutterIconColorDeleted', '#dc3545')),
            gutterIconSize: 'contain',
            overviewRulerColor: showInOverviewRuler ? config.get('gutterIconColorDeleted', '#dc3545') : undefined,
            overviewRulerLane: showInOverviewRuler ? vscode.OverviewRulerLane.Left : undefined,
        });

        // Decoration for when file has uncommitted changes (dimmed version)
        this.decorationTypes.addedDimmed = vscode.window.createTextEditorDecorationType({
            backgroundColor: this.dimColor(config.get('addedLineColor', 'rgba(40, 167, 69, 0.4)')),
            isWholeLine: true,
            opacity: '0.5'
        });

        this.decorationTypes.modifiedDimmed = vscode.window.createTextEditorDecorationType({
            backgroundColor: this.dimColor(config.get('modifiedLineColor', 'rgba(255, 193, 7, 0.4)')),
            isWholeLine: true,
            opacity: '0.5'
        });
    }

    /**
     * Create an SVG data URI for the gutter icon (vertical bar)
     * @param {string} color - Color of the icon
     * @returns {vscode.Uri}
     */
    createGutterIcon(color) {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="6" height="16" viewBox="0 0 6 16">
            <rect x="0" y="0" width="3" height="16" fill="${color}"/>
        </svg>`;
        return vscode.Uri.parse(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`);
    }

    /**
     * Create an SVG data URI for deleted line indicator (triangle)
     * @param {string} color - Color of the icon
     * @returns {vscode.Uri}
     */
    createDeletedGutterIcon(color) {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="6" height="16" viewBox="0 0 6 16">
            <polygon points="0,6 6,8 0,10" fill="${color}"/>
        </svg>`;
        return vscode.Uri.parse(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`);
    }

    /**
     * Dim a color by reducing its opacity
     * @param {string} color - RGBA color string
     * @returns {string}
     */
    dimColor(color) {
        // If it's rgba, reduce the alpha
        const rgbaMatch = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (rgbaMatch) {
            const [, r, g, b, a = 1] = rgbaMatch;
            return `rgba(${r}, ${g}, ${b}, ${parseFloat(a) * 0.3})`;
        }
        return color;
    }

    /**
     * Apply decorations to an editor based on change data
     * @param {vscode.TextEditor} editor - The text editor
     * @param {{added: number[], modified: number[], deleted: number[], wasInLastCommit: boolean}} changes - Change data
     * @param {boolean} hasUncommittedChanges - Whether file has uncommitted changes
     */
    applyDecorations(editor, changes, hasUncommittedChanges = false) {
        if (!editor || !changes) {
            return;
        }

        const document = editor.document;
        const filePath = document.uri.fsPath;

        // Clear existing decorations for this file
        this.clearDecorations(editor);

        // If file wasn't in last commit, nothing to highlight
        if (!changes.wasInLastCommit) {
            return;
        }

        const lineCount = document.lineCount;

        // Create decoration ranges
        const addedRanges = [];
        const modifiedRanges = [];
        const deletedRanges = [];

        // Process added lines
        for (const lineNum of changes.added) {
            if (lineNum >= 1 && lineNum <= lineCount) {
                const range = new vscode.Range(lineNum - 1, 0, lineNum - 1, 0);
                addedRanges.push({ range });
            }
        }

        // Process modified lines
        for (const lineNum of changes.modified) {
            if (lineNum >= 1 && lineNum <= lineCount) {
                const range = new vscode.Range(lineNum - 1, 0, lineNum - 1, 0);
                modifiedRanges.push({ range });
            }
        }

        // Process deleted line indicators
        for (const lineNum of changes.deleted) {
            if (lineNum >= 1 && lineNum <= lineCount) {
                const range = new vscode.Range(lineNum - 1, 0, lineNum - 1, 0);
                deletedRanges.push({ range });
            }
        }

        // Apply decorations based on uncommitted changes status
        if (hasUncommittedChanges) {
            // Use dimmed versions when there are uncommitted changes
            editor.setDecorations(this.decorationTypes.addedDimmed, addedRanges);
            editor.setDecorations(this.decorationTypes.modifiedDimmed, modifiedRanges);
        } else {
            editor.setDecorations(this.decorationTypes.added, addedRanges);
            editor.setDecorations(this.decorationTypes.modified, modifiedRanges);
        }
        
        editor.setDecorations(this.decorationTypes.deleted, deletedRanges);

        // Store active decorations
        this.activeDecorations.set(filePath, {
            added: addedRanges,
            modified: modifiedRanges,
            deleted: deletedRanges,
            hasUncommittedChanges
        });
    }

    /**
     * Clear decorations from an editor
     * @param {vscode.TextEditor} editor - The text editor
     */
    clearDecorations(editor) {
        if (!editor) {
            return;
        }

        Object.values(this.decorationTypes).forEach(decorationType => {
            if (decorationType) {
                editor.setDecorations(decorationType, []);
            }
        });

        const filePath = editor.document.uri.fsPath;
        this.activeDecorations.delete(filePath);
    }

    /**
     * Clear all decorations from all editors
     */
    clearAllDecorations() {
        vscode.window.visibleTextEditors.forEach(editor => {
            this.clearDecorations(editor);
        });
        this.activeDecorations.clear();
    }

    /**
     * Dispose all decoration types
     */
    disposeDecorationTypes() {
        Object.values(this.decorationTypes).forEach(decorationType => {
            if (decorationType) {
                decorationType.dispose();
            }
        });
        this.decorationTypes = {};
    }

    /**
     * Refresh decoration types (when configuration changes)
     */
    refreshDecorationTypes() {
        this.createDecorationTypes();
    }

    /**
     * Dispose manager and cleanup
     */
    dispose() {
        this.clearAllDecorations();
        this.disposeDecorationTypes();
    }
}

module.exports = DecorationManager;

