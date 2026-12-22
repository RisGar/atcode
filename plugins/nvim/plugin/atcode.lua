if vim.g.loaded_atcode then
    return
end
vim.g.loaded_atcode = true

local group = vim.api.nvim_create_augroup("ATCode", { clear = true })

-- throttled events
vim.api.nvim_create_autocmd({ "BufEnter", "CursorMoved", "CursorMovedI" }, {
    group = group,
    callback = function()
        require("atcode").send_heartbeat()
    end,
})

-- save events
vim.api.nvim_create_autocmd("BufWritePost", {
    group = group,
    callback = function()
        require("atcode").send_heartbeat()
    end,
})

-- flush buffered heartbeats to PDS on exit
vim.api.nvim_create_autocmd("VimLeavePre", {
    group = group,
    callback = function()
        require("atcode").sync()
    end,
})

local subcommands = {
    -- manual sync
    Sync = function()
        require("atcode").sync()
    end,

    -- manual heartbeat
    Beat = function()
        require("atcode").send_heartbeat()
    end,
}

-- user commands
vim.api.nvim_create_user_command("ATCode", function(opts)
    local cmd = subcommands[opts.args]
    if cmd then
        cmd()
    else
        vim.notify("unknown ATCode subcommand: " .. opts.args, vim.log.levels.ERROR)
    end
end, {
    nargs = 1,
    desc = "commands for ATCode",
    complete = function(arg_lead)
        return vim.tbl_filter(function(name)
            return vim.startswith(name, arg_lead)
        end, vim.tbl_keys(subcommands))
    end,
})
