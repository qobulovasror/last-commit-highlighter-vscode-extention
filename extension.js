const vscode = require('vscode');
const gitUtils = require('./src/gitUtils');
const DecorationManager = require('./src/decorationManager');

/** @type {DecorationManager} */
let decorationManager;

/** @type {boolean} */
let isEnabled = true;

/** @type {Map<string, NodeJS.Timeout>} */
const debounceTimers = new Map();

/** @type {Map<string, {changes: object, timestamp: number}>} */
const changeCache = new Map();

/** @type {string|null} */
let lastKnownCommitHash = null;

/** @type {vscode.StatusBarItem} */
let statusBarItem;

const CACHE_DURATION = 10000; // 10 seconds cache

/**
 * Activate the extension
 * @param {vscode.ExtensionContext} context
 */
async function activate(context) {
    // Initialize decoration manager
    decorationManager = new DecorationManager();

    // Create status bar item
    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    statusBarItem.command = 'last-commit-highlighter.toggle';
    context.subscriptions.push(statusBarItem);

    // Load initial enabled state from configuration
    isEnabled = vscode.workspace.getConfiguration('lastCommitHighlighter').get('enabled', true);
    updateStatusBar();

    // Register commands
    const toggleCommand = vscode.commands.registerCommand('last-commit-highlighter.toggle', () => {
        isEnabled = !isEnabled;
        updateStatusBar();
        
        if (isEnabled) {
            // Re-highlight all visible editors
            vscode.window.visibleTextEditors.forEach(editor => {
                updateEditorDecorations(editor);
            });
            vscode.window.showInformationMessage('Last Commit Highlighter: Enabled');
        } else {
            // Clear all decorations
            decorationManager.clearAllDecorations();
            vscode.window.showInformationMessage('Last Commit Highlighter: Disabled');
        }
    });

    const refreshCommand = vscode.commands.registerCommand('last-commit-highlighter.refresh', async () => {
        // Clear cache and refresh all
        changeCache.clear();
        lastKnownCommitHash = null;
        
        for (const editor of vscode.window.visibleTextEditors) {
            await updateEditorDecorations(editor);
        }
        
        vscode.window.showInformationMessage('Last Commit Highlighter: Refreshed');
    });

    context.subscriptions.push(toggleCommand, refreshCommand);

    // Register event listeners
    
    // When active editor changes
    context.subscriptions.push(
        vscode.window.onDidChangeActiveTextEditor(async (editor) => {
            if (editor && isEnabled) {
                await updateEditorDecorations(editor);
            }
        })
    );

    // When visible editors change
    context.subscriptions.push(
        vscode.window.onDidChangeVisibleTextEditors(async (editors) => {
            if (isEnabled) {
                for (const editor of editors) {
                    await updateEditorDecorations(editor);
                }
            }
        })
    );

    // When document changes (with debounce for performance)
    context.subscriptions.push(
        vscode.workspace.onDidChangeTextDocument((event) => {
            if (!isEnabled) return;
            
            const editor = vscode.window.visibleTextEditors.find(
                e => e.document === event.document
            );
            
            if (editor) {
                debouncedUpdate(editor);
            }
        })
    );

    // When document is saved
    context.subscriptions.push(
        vscode.workspace.onDidSaveTextDocument(async (document) => {
            if (!isEnabled) return;
            
            // Clear cache for this file since it might have been committed
            const filePath = document.uri.fsPath;
            changeCache.delete(filePath);
            
            const editor = vscode.window.visibleTextEditors.find(
                e => e.document === document
            );
            
            if (editor) {
                await updateEditorDecorations(editor);
            }
        })
    );

    // When configuration changes
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration((event) => {
            if (event.affectsConfiguration('lastCommitHighlighter')) {
                // Reload enabled state
                isEnabled = vscode.workspace.getConfiguration('lastCommitHighlighter').get('enabled', true);
                updateStatusBar();
                
                // Recreate decoration types with new colors
                decorationManager.refreshDecorationTypes();
                
                // Re-apply decorations
                if (isEnabled) {
                    vscode.window.visibleTextEditors.forEach(editor => {
                        updateEditorDecorations(editor);
                    });
                }
            }
        })
    );

    // Watch for git changes (new commits)
    setupGitWatcher(context);

    // Initial decoration for active editor
    if (vscode.window.activeTextEditor && isEnabled) {
        await updateEditorDecorations(vscode.window.activeTextEditor);
    }
}

/**
 * Update status bar with current state
 */
function updateStatusBar() {
    if (isEnabled) {
        statusBarItem.text = '$(git-commit) LCH';
        statusBarItem.tooltip = 'Last Commit Highlighter: ON (click to toggle)';
        statusBarItem.backgroundColor = undefined;
    } else {
        statusBarItem.text = '$(git-commit) LCH (OFF)';
        statusBarItem.tooltip = 'Last Commit Highlighter: OFF (click to toggle)';
        statusBarItem.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    }
    statusBarItem.show();
}

/**
 * Debounced update for document changes
 * @param {vscode.TextEditor} editor
 */
function debouncedUpdate(editor) {
    const config = vscode.workspace.getConfiguration('lastCommitHighlighter');
    const debounceDelay = config.get('debounceDelay', 300);
    
    const filePath = editor.document.uri.fsPath;
    
    // Clear existing timer for this file
    if (debounceTimers.has(filePath)) {
        clearTimeout(debounceTimers.get(filePath));
    }
    
    // Set new timer
    const timer = setTimeout(async () => {
        debounceTimers.delete(filePath);
        await updateEditorDecorations(editor);
    }, debounceDelay);
    
    debounceTimers.set(filePath, timer);
}

/**
 * Update decorations for a specific editor
 * @param {vscode.TextEditor} editor
 */
async function updateEditorDecorations(editor) {
    if (!editor || !isEnabled) {
        return;
    }

    const document = editor.document;
    
    // Skip non-file documents
    if (document.uri.scheme !== 'file') {
        return;
    }

    const filePath = document.uri.fsPath;
    const workspaceFolder = vscode.workspace.getWorkspaceFolder(document.uri);
    
    if (!workspaceFolder) {
        return;
    }

    const workspacePath = workspaceFolder.uri.fsPath;

    try {
        // Check if this is a git repository
        const isGitRepo = await gitUtils.isGitRepository(workspacePath);
        if (!isGitRepo) {
            decorationManager.clearDecorations(editor);
            return;
        }

        // Check if there are any commits
        const hasCommits = await gitUtils.hasCommits(workspacePath);
        if (!hasCommits) {
            // No commits yet - show info in status bar
            statusBarItem.text = '$(git-commit) LCH (no commits)';
            statusBarItem.tooltip = 'Last Commit Highlighter: No commits in repository yet';
            decorationManager.clearDecorations(editor);
            return;
        }

        // Check cache
        const cachedData = changeCache.get(filePath);
        const currentTime = Date.now();
        
        let changes;
        
        if (cachedData && (currentTime - cachedData.timestamp) < CACHE_DURATION) {
            changes = cachedData.changes;
        } else {
            // Get last commit changes for this file
            changes = await gitUtils.getLastCommitChanges(filePath, workspacePath);
            
            if (changes) {
                changeCache.set(filePath, {
                    changes,
                    timestamp: currentTime
                });
            }
        }

        if (!changes) {
            decorationManager.clearDecorations(editor);
            return;
        }

        // Check if file has uncommitted changes
        const hasUncommittedChanges = await gitUtils.hasUncommittedChanges(filePath, workspacePath);

        // Apply decorations
        decorationManager.applyDecorations(editor, changes, hasUncommittedChanges);

        // Update status bar with commit info
        if (changes.wasInLastCommit) {
            const commitInfo = await gitUtils.getLastCommitInfo(workspacePath);
            if (commitInfo) {
                statusBarItem.tooltip = `Last Commit Highlighter: ON\n` +
                    `Commit: ${commitInfo.hash.substring(0, 7)}\n` +
                    `Message: ${commitInfo.message}\n` +
                    `Author: ${commitInfo.author}\n` +
                    `Date: ${commitInfo.date}\n` +
                    `(click to toggle)`;
            }
        }
        
        updateStatusBar();

    } catch {
        decorationManager.clearDecorations(editor);
    }
}

/**
 * Setup file watcher for git changes
 * @param {vscode.ExtensionContext} context
 */
function setupGitWatcher(context) {
    // Watch for changes in .git folder (indicates new commits, merges, etc.)
    const gitPattern = new vscode.RelativePattern(
        vscode.workspace.workspaceFolders?.[0] || '',
        '.git/HEAD'
    );

    const watcher = vscode.workspace.createFileSystemWatcher(gitPattern);

    watcher.onDidChange(async () => {
        // Git HEAD changed - might be a new commit
        const workspacePath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (workspacePath) {
            const currentHash = await gitUtils.getLastCommitHash(workspacePath);
            
            if (currentHash && currentHash !== lastKnownCommitHash) {
                lastKnownCommitHash = currentHash;
                
                // Clear cache and refresh all editors
                changeCache.clear();
                
                for (const editor of vscode.window.visibleTextEditors) {
                    await updateEditorDecorations(editor);
                }
            }
        }
    });

    context.subscriptions.push(watcher);
    
    // Also watch for index changes (staging/unstaging)
    const indexPattern = new vscode.RelativePattern(
        vscode.workspace.workspaceFolders?.[0] || '',
        '.git/index'
    );

    const indexWatcher = vscode.workspace.createFileSystemWatcher(indexPattern);
    
    indexWatcher.onDidChange(async () => {
        // Index changed - refresh to update uncommitted changes status
        for (const editor of vscode.window.visibleTextEditors) {
            await updateEditorDecorations(editor);
        }
    });

    context.subscriptions.push(indexWatcher);
}

/**
 * Deactivate the extension
 */
function deactivate() {
    // Clear all timers
    debounceTimers.forEach(timer => clearTimeout(timer));
    debounceTimers.clear();
    
    // Clear cache
    changeCache.clear();
    
    // Dispose decoration manager
    if (decorationManager) {
        decorationManager.dispose();
    }
    
    // Dispose status bar
    if (statusBarItem) {
        statusBarItem.dispose();
    }
}

module.exports = {
    activate,
    deactivate
};
