local M = {}

local defaults = {
    bin = "atcode",
    throttle_ms = 30000,
    root_markers = { ".git", ".jj", "flake.nix" },
    ignore_files = { ".atcodeignore" },
}

---@return table plugin config
local function get_config()
    local user_cfg = vim.g.atcode
    if type(user_cfg) == "function" then
        user_cfg = user_cfg()
    end
    return vim.tbl_deep_extend("force", defaults, user_cfg or {})
end

---@param markers string[] root markers to find the current project
---@return string|nil name of the current project if it can be found
local function get_project_name(markers)
    local root = vim.fs.root(0, markers)
    return root and vim.fn.fnamemodify(root, ":t") or nil
end

---@return boolean whether the current buffer should be ignored for a heartbeat
local function should_ignore_buffer(ignore_files)
    if
        vim.fn.reg_executing() ~= "" -- macro is executing
        or vim.bo.buftype ~= "" -- non-file
        or vim.bo.filetype == "" -- unnamed scratch
        or vim.api.nvim_buf_get_name(0) == "" -- empty filetypes
        or not vim.bo.modifiable -- non-modifiable
        or vim.bo.readonly -- read-only
        or vim.fs.root(0, ignore_files) ~= nil
    then
        return true
    end

    return false
end

local last_sent = 0

function M.send_heartbeat()
    local cfg = get_config()
    local now = vim.uv.now()
    if now - last_sent < cfg.throttle_ms then
        return
    end

    if should_ignore_buffer(cfg.ignore_files) then
        return
    end

    last_sent = now

    local project = get_project_name(cfg.root_markers)
    if project == nil then
        return
    end

    vim.system({
        cfg.bin,
        "beat",
        "--lang",
        vim.bo.filetype, -- already checked to be non-null before
        "--project",
        project,
    })
end

function M.sync()
    local cfg = get_config()
    vim.system({ cfg.bin, "sync" })
end

return M
