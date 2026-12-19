# Painel de Otimização do PC (Windows 10/11)
# Execute pelo arquivo "Abrir Painel.bat" (pede permissão de administrador).

# --- Reabre como administrador, se necessário ---
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal($identity)
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Start-Process powershell.exe -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$PSCommandPath`""
    exit
}

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

# --- Cores e fontes ---
$corFundo   = [System.Drawing.Color]::FromArgb(24, 26, 33)
$corCartao  = [System.Drawing.Color]::FromArgb(36, 39, 50)
$corBotao   = [System.Drawing.Color]::FromArgb(52, 56, 72)
$corDestaque= [System.Drawing.Color]::FromArgb(64, 156, 255)
$corTexto   = [System.Drawing.Color]::FromArgb(230, 232, 240)
$corSuave   = [System.Drawing.Color]::FromArgb(150, 156, 175)
$fonte      = New-Object System.Drawing.Font("Segoe UI", 10)
$fonteNegr  = New-Object System.Drawing.Font("Segoe UI", 10, [System.Drawing.FontStyle]::Bold)
$fonteTitulo= New-Object System.Drawing.Font("Segoe UI", 16, [System.Drawing.FontStyle]::Bold)

# --- Janela ---
$form = New-Object System.Windows.Forms.Form
$form.Text = "Painel de Otimização do PC"
$form.Size = New-Object System.Drawing.Size(900, 790)
$form.StartPosition = "CenterScreen"
$form.BackColor = $corFundo
$form.ForeColor = $corTexto
$form.Font = $fonte
$form.FormBorderStyle = "FixedSingle"
$form.MaximizeBox = $false

$titulo = New-Object System.Windows.Forms.Label
$titulo.Text = "Painel de Otimização"
$titulo.Font = $fonteTitulo
$titulo.AutoSize = $true
$titulo.Location = New-Object System.Drawing.Point(20, 15)
$form.Controls.Add($titulo)

$sub = New-Object System.Windows.Forms.Label
$sub.Text = "$env:COMPUTERNAME  •  " + (Get-CimInstance Win32_OperatingSystem).Caption
$sub.ForeColor = $corSuave
$sub.AutoSize = $true
$sub.Location = New-Object System.Drawing.Point(22, 50)
$form.Controls.Add($sub)

# --- Cartões de monitoramento (CPU, RAM, Disco, Tempo ligado) ---
function Novo-Cartao($rotulo, $x) {
    $p = New-Object System.Windows.Forms.Panel
    $p.Size = New-Object System.Drawing.Size(200, 95)
    $p.Location = New-Object System.Drawing.Point($x, 80)
    $p.BackColor = $corCartao

    $l = New-Object System.Windows.Forms.Label
    $l.Text = $rotulo
    $l.ForeColor = $corSuave
    $l.AutoSize = $true
    $l.Location = New-Object System.Drawing.Point(12, 8)
    $p.Controls.Add($l)

    $v = New-Object System.Windows.Forms.Label
    $v.Text = "..."
    $v.Font = New-Object System.Drawing.Font("Segoe UI", 15, [System.Drawing.FontStyle]::Bold)
    $v.AutoSize = $true
    $v.Location = New-Object System.Drawing.Point(10, 28)
    $p.Controls.Add($v)

    $b = New-Object System.Windows.Forms.ProgressBar
    $b.Size = New-Object System.Drawing.Size(176, 10)
    $b.Location = New-Object System.Drawing.Point(12, 72)
    $b.Maximum = 100
    $p.Controls.Add($b)

    $form.Controls.Add($p)
    return @{ Valor = $v; Barra = $b }
}

$cCpu   = Novo-Cartao "Processador (CPU)" 20
$cRam   = Novo-Cartao "Memória (RAM)" 233
$cDisco = Novo-Cartao "Disco C:" 446
$cTempo = Novo-Cartao "Tempo ligado" 659

# --- Área de log ---
$log = New-Object System.Windows.Forms.TextBox
$log.Multiline = $true
$log.ReadOnly = $true
$log.ScrollBars = "Vertical"
$log.BackColor = [System.Drawing.Color]::FromArgb(16, 17, 22)
$log.ForeColor = [System.Drawing.Color]::FromArgb(140, 220, 160)
$log.Font = New-Object System.Drawing.Font("Consolas", 9)
$log.BorderStyle = "None"
$log.Size = New-Object System.Drawing.Size(845, 205)
$log.Location = New-Object System.Drawing.Point(20, 525)
$form.Controls.Add($log)

function Log($msg) {
    $log.AppendText("[" + (Get-Date -Format "HH:mm:ss") + "] " + $msg + "`r`n")
    [System.Windows.Forms.Application]::DoEvents()
}

function Confirmar($msg) {
    return [System.Windows.Forms.MessageBox]::Show($msg, "Confirmar", "YesNo", "Question") -eq "Yes"
}

function Formatar-Tamanho($bytes) {
    if ($bytes -ge 1GB) { return "{0:N2} GB" -f ($bytes / 1GB) }
    return "{0:N1} MB" -f ($bytes / 1MB)
}

# --- Ações ---
function Limpar-Pasta($caminho) {
    $liberado = 0
    if (-not (Test-Path $caminho)) { return 0 }
    Get-ChildItem -LiteralPath $caminho -Force -ErrorAction SilentlyContinue | ForEach-Object {
        $tam = 0
        if ($_.PSIsContainer) {
            $tam = (Get-ChildItem -LiteralPath $_.FullName -Recurse -Force -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
        } else { $tam = $_.Length }
        try {
            Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction Stop
            $liberado += [int64]$tam
        } catch { }  # arquivos em uso são ignorados
    }
    return $liberado
}

function Acao-Temporarios {
    Log "Limpando arquivos temporários..."
    $total = 0
    foreach ($p in @($env:TEMP, "$env:windir\Temp", "$env:LOCALAPPDATA\Microsoft\Windows\INetCache", "$env:LOCALAPPDATA\CrashDumps")) {
        $l = Limpar-Pasta $p
        Log ("  {0}: {1}" -f $p, (Formatar-Tamanho $l))
        $total += $l
    }
    Log ("Concluído. Espaço liberado: " + (Formatar-Tamanho $total) + " (arquivos em uso foram mantidos)")
}

function Acao-Lixeira {
    if (-not (Confirmar "Esvaziar a Lixeira? Os arquivos não poderão ser recuperados.")) { return }
    try { Clear-RecycleBin -Force -ErrorAction Stop; Log "Lixeira esvaziada." }
    catch { Log "Lixeira já estava vazia ou não pôde ser esvaziada." }
}

function Acao-DNS {
    ipconfig /flushdns | Out-Null
    Log "Cache de DNS limpo (ajuda quando sites não carregam)."
}

function Acao-AltoDesempenho {
    $guid = "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c"
    powercfg -setactive $guid 2>$null
    if ($LASTEXITCODE -ne 0) {
        powercfg -duplicatescheme $guid | Out-Null
        powercfg -setactive $guid 2>$null
    }
    if ($LASTEXITCODE -eq 0) { Log "Plano de energia: Alto desempenho ativado." }
    else { Log "Não foi possível ativar o Alto desempenho neste PC." }
}

function Acao-Equilibrado {
    powercfg -setactive 381b4222-f694-41f0-9685-ff5bb260df2e
    Log "Plano de energia: Equilibrado (padrão, economiza bateria)."
}

function Acao-WindowsUpdate([switch]$Silencioso) {
    if (-not $Silencioso -and -not (Confirmar "Limpar o cache de downloads do Windows Update? É seguro; atualizações pendentes serão baixadas de novo.")) { return }
    Log "Parando o serviço do Windows Update..."
    Stop-Service wuauserv -Force -ErrorAction SilentlyContinue
    Stop-Service bits -Force -ErrorAction SilentlyContinue
    $l = Limpar-Pasta "$env:windir\SoftwareDistribution\Download"
    Start-Service bits -ErrorAction SilentlyContinue
    Start-Service wuauserv -ErrorAction SilentlyContinue
    Log ("Cache do Windows Update limpo: " + (Formatar-Tamanho $l))
}

function Acao-OtimizarDisco {
    Log "Abrindo otimização da unidade C: em outra janela (TRIM para SSD, desfragmentação para HD)..."
    Start-Process powershell.exe -ArgumentList "-NoProfile -Command `"Optimize-Volume -DriveLetter C -Verbose; Write-Host ''; Read-Host 'Pronto. Pressione Enter para fechar'`""
}

function Acao-SFC {
    if (-not (Confirmar "Verificar e reparar arquivos do sistema? Pode levar de 10 a 30 minutos (abre em outra janela).")) { return }
    Start-Process cmd.exe -ArgumentList "/k DISM /Online /Cleanup-Image /RestoreHealth && sfc /scannow"
    Log "Verificação do sistema iniciada em outra janela (DISM + SFC)."
}

function Acao-PontoRestauracao {
    Log "Criando ponto de restauração..."
    try {
        Enable-ComputerRestore -Drive "$env:SystemDrive\" -ErrorAction SilentlyContinue
        Checkpoint-Computer -Description "Painel de Otimizacao" -RestorePointType MODIFY_SETTINGS -ErrorAction Stop
        Log "Ponto de restauração criado."
    } catch {
        Log ("Não foi possível criar: " + $_.Exception.Message + " (o Windows só permite um a cada 24h)")
    }
}

function Acao-LimpezaDisco {
    Start-Process cleanmgr.exe -ArgumentList "/d C:"
    Log "Limpeza de Disco do Windows aberta."
}

function Acao-Inicializacao {
    $itens = @()
    foreach ($chave in @("HKCU:\Software\Microsoft\Windows\CurrentVersion\Run",
                         "HKLM:\Software\Microsoft\Windows\CurrentVersion\Run",
                         "HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run")) {
        if (Test-Path $chave) {
            $props = Get-ItemProperty $chave
            $props.PSObject.Properties | Where-Object { $_.Name -notlike "PS*" } | ForEach-Object {
                $itens += [pscustomobject]@{ Nome = $_.Name; Comando = $_.Value; Local = $chave }
            }
        }
    }
    foreach ($pasta in @([Environment]::GetFolderPath("Startup"), [Environment]::GetFolderPath("CommonStartup"))) {
        Get-ChildItem $pasta -ErrorAction SilentlyContinue | ForEach-Object {
            $itens += [pscustomobject]@{ Nome = $_.BaseName; Comando = $_.FullName; Local = "Pasta Inicializar" }
        }
    }
    Log ("Programas que iniciam com o Windows: " + $itens.Count)
    foreach ($i in $itens) { Log ("  • " + $i.Nome) }
    Log "Para desativar algum, use a aba 'Inicializar' do Gerenciador de Tarefas (aberto agora)."
    Start-Process taskmgr.exe -ArgumentList "/0 /startup"
}

function Acao-Processos {
    $f = New-Object System.Windows.Forms.Form
    $f.Text = "Programas que mais usam memória"
    $f.Size = New-Object System.Drawing.Size(560, 480)
    $f.StartPosition = "CenterParent"
    $f.BackColor = $corFundo
    $f.ForeColor = $corTexto
    $f.Font = $fonte

    $lista = New-Object System.Windows.Forms.ListView
    $lista.View = "Details"
    $lista.FullRowSelect = $true
    $lista.BackColor = $corCartao
    $lista.ForeColor = $corTexto
    $lista.Size = New-Object System.Drawing.Size(520, 360)
    $lista.Location = New-Object System.Drawing.Point(12, 12)
    [void]$lista.Columns.Add("Programa", 260)
    [void]$lista.Columns.Add("Memória", 120)
    [void]$lista.Columns.Add("PID", 100)
    $f.Controls.Add($lista)

    $carregar = {
        $lista.Items.Clear()
        Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 20 | ForEach-Object {
            $it = New-Object System.Windows.Forms.ListViewItem($_.ProcessName)
            [void]$it.SubItems.Add((Formatar-Tamanho $_.WorkingSet64))
            [void]$it.SubItems.Add([string]$_.Id)
            [void]$lista.Items.Add($it)
        }
    }
    & $carregar

    $bFim = New-Object System.Windows.Forms.Button
    $bFim.Text = "Finalizar selecionado"
    $bFim.Size = New-Object System.Drawing.Size(180, 36)
    $bFim.Location = New-Object System.Drawing.Point(12, 385)
    $bFim.FlatStyle = "Flat"
    $bFim.BackColor = [System.Drawing.Color]::FromArgb(190, 60, 60)
    $bFim.Add_Click({
        if ($lista.SelectedItems.Count -eq 0) { return }
        $sel = $lista.SelectedItems[0]
        $nome = $sel.Text; $id = [int]$sel.SubItems[2].Text
        if (Confirmar "Finalizar '$nome'? Trabalho não salvo nesse programa será perdido.") {
            try { Stop-Process -Id $id -Force -ErrorAction Stop; Log "Processo finalizado: $nome" }
            catch { Log "Não foi possível finalizar $nome." }
            & $carregar
        }
    })
    $f.Controls.Add($bFim)

    $bAtual = New-Object System.Windows.Forms.Button
    $bAtual.Text = "Atualizar"
    $bAtual.Size = New-Object System.Drawing.Size(120, 36)
    $bAtual.Location = New-Object System.Drawing.Point(204, 385)
    $bAtual.FlatStyle = "Flat"
    $bAtual.BackColor = $corBotao
    $bAtual.Add_Click($carregar)
    $f.Controls.Add($bAtual)

    [void]$f.ShowDialog($form)
}

function Definir-Reg($caminho, $nome, $valor) {
    if (-not (Test-Path $caminho)) { New-Item -Path $caminho -Force | Out-Null }
    Set-ItemProperty -Path $caminho -Name $nome -Value $valor -Type DWord -Force
}

function Acao-AjustesDesempenho {
    # Efeitos visuais: "Ajustar para melhor desempenho" (mantém fontes suaves)
    Definir-Reg "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\VisualEffects" "VisualFXSetting" 2
    Definir-Reg "HKCU:\Control Panel\Desktop\WindowMetrics" "MinAnimate" 0
    Set-ItemProperty "HKCU:\Control Panel\Desktop" -Name "MenuShowDelay" -Value "0"
    Definir-Reg "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced" "TaskbarAnimations" 0
    Log "Efeitos visuais ajustados para desempenho (menus e janelas mais rápidos)."

    # Apps em segundo plano desligados
    Definir-Reg "HKCU:\Software\Microsoft\Windows\CurrentVersion\BackgroundAccessApplications" "GlobalUserDisabled" 1
    Log "Apps da Loja rodando em segundo plano: desativados."

    # Gravação em segundo plano do Xbox Game Bar desligada, Modo de Jogo ligado
    Definir-Reg "HKCU:\System\GameConfigStore" "GameDVR_Enabled" 0
    Definir-Reg "HKCU:\Software\Microsoft\Windows\CurrentVersion\GameDVR" "AppCaptureEnabled" 0
    Definir-Reg "HKCU:\Software\Microsoft\GameBar" "AutoGameModeEnabled" 1
    Log "Gravação em segundo plano de jogos desligada; Modo de Jogo ligado."

    # Dicas e sugestões do Windows (consomem CPU/rede em segundo plano)
    Definir-Reg "HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager" "SubscribedContent-338389Enabled" 0
    Definir-Reg "HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager" "SystemPaneSuggestionsEnabled" 0
    Log "Dicas e sugestões do Windows desligadas."
    Log "Alguns ajustes visuais aparecem após sair e entrar de novo na conta (ou reiniciar)."
}

function Acao-RestaurarPadroes {
    if (-not (Confirmar "Desfazer os ajustes de desempenho e voltar ao padrão do Windows?")) { return }
    Definir-Reg "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\VisualEffects" "VisualFXSetting" 0
    Definir-Reg "HKCU:\Control Panel\Desktop\WindowMetrics" "MinAnimate" 1
    Set-ItemProperty "HKCU:\Control Panel\Desktop" -Name "MenuShowDelay" -Value "400"
    Definir-Reg "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced" "TaskbarAnimations" 1
    Definir-Reg "HKCU:\Software\Microsoft\Windows\CurrentVersion\BackgroundAccessApplications" "GlobalUserDisabled" 0
    Definir-Reg "HKCU:\System\GameConfigStore" "GameDVR_Enabled" 1
    Definir-Reg "HKCU:\Software\Microsoft\Windows\CurrentVersion\GameDVR" "AppCaptureEnabled" 1
    Definir-Reg "HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager" "SubscribedContent-338389Enabled" 1
    Definir-Reg "HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager" "SystemPaneSuggestionsEnabled" 1
    powercfg -h on 2>$null
    Acao-Equilibrado
    Log "Padrões do Windows restaurados. Reinicie para aplicar tudo."
}

function Acao-Tudo {
    $msg = "OTIMIZAR TUDO vai, em sequência:`n`n" +
           "1. Criar um ponto de restauração (segurança)`n" +
           "2. Limpar temporários, Lixeira, DNS, cache do Windows Update e relatórios de erro`n" +
           "3. Ativar o plano de energia Alto desempenho`n" +
           "4. Ajustar efeitos visuais, apps em segundo plano e Modo de Jogo`n" +
           "5. Otimizar a unidade C: (TRIM/desfragmentação)`n`n" +
           "Feche seus programas antes. Tudo pode ser desfeito pelo botão 'Restaurar padrões'. Continuar?"
    if (-not (Confirmar $msg)) { return }
    Log "===== OTIMIZAR TUDO: início ====="
    Acao-PontoRestauracao
    Acao-Temporarios
    try { Clear-RecycleBin -Force -ErrorAction Stop; Log "Lixeira esvaziada." } catch { Log "Lixeira já estava vazia." }
    Acao-DNS
    Acao-WindowsUpdate -Silencioso
    Acao-RelatoriosErro
    Acao-AltoDesempenho
    Acao-AjustesDesempenho
    Acao-OtimizarDisco
    Log "===== OTIMIZAR TUDO: concluído ====="
    Log "Quando a janela de otimização do disco terminar, REINICIE o PC para sentir a diferença."
    Log "Dica extra: veja 'Programas na inicialização' e desative o que não usa todo dia."
    if (Confirmar "Otimização concluída! Reiniciar o PC agora? (Salve seus arquivos antes; se a janela do disco ainda estiver rodando, escolha Não e reinicie depois.)") {
        Restart-Computer -Force
    }
}

# --- Novas ações: Limpeza ---
function Acao-Navegadores {
    $abertos = Get-Process chrome, msedge, firefox, brave, opera -ErrorAction SilentlyContinue
    if ($abertos) {
        if (-not (Confirmar "Há navegadores abertos. Feche-os para limpar tudo. Fechar os navegadores agora? (Abas abertas podem ser perdidas)")) { return }
        $abertos | Stop-Process -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
    }
    Log "Limpando cache dos navegadores (senhas, histórico e logins são mantidos)..."
    $total = 0
    $bases = @(
        @{ Nome = "Chrome"; Raiz = "$env:LOCALAPPDATA\Google\Chrome\User Data" },
        @{ Nome = "Edge";   Raiz = "$env:LOCALAPPDATA\Microsoft\Edge\User Data" },
        @{ Nome = "Brave";  Raiz = "$env:LOCALAPPDATA\BraveSoftware\Brave-Browser\User Data" }
    )
    foreach ($nav in $bases) {
        if (-not (Test-Path $nav.Raiz)) { continue }
        $l = 0
        Get-ChildItem $nav.Raiz -Directory -ErrorAction SilentlyContinue | ForEach-Object {
            foreach ($sub in @("Cache", "Code Cache", "GPUCache", "Service Worker\CacheStorage")) {
                $l += Limpar-Pasta (Join-Path $_.FullName $sub)
            }
        }
        Log ("  {0}: {1}" -f $nav.Nome, (Formatar-Tamanho $l)); $total += $l
    }
    $ff = "$env:LOCALAPPDATA\Mozilla\Firefox\Profiles"
    if (Test-Path $ff) {
        $l = 0
        Get-ChildItem $ff -Directory -ErrorAction SilentlyContinue | ForEach-Object { $l += Limpar-Pasta (Join-Path $_.FullName "cache2") }
        Log ("  Firefox: " + (Formatar-Tamanho $l)); $total += $l
    }
    Log ("Cache dos navegadores limpo: " + (Formatar-Tamanho $total))
}

function Acao-Miniaturas {
    Log "Limpando cache de miniaturas (a área de trabalho pisca por um instante)..."
    Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 1
    $total = 0
    Get-ChildItem "$env:LOCALAPPDATA\Microsoft\Windows\Explorer" -Filter "thumbcache_*.db" -Force -ErrorAction SilentlyContinue | ForEach-Object {
        $t = $_.Length
        try { Remove-Item $_.FullName -Force -ErrorAction Stop; $total += $t } catch { }
    }
    Start-Sleep -Seconds 1
    if (-not (Get-Process explorer -ErrorAction SilentlyContinue)) { Start-Process explorer.exe }
    Log ("Cache de miniaturas limpo: " + (Formatar-Tamanho $total))
}

function Acao-RelatoriosErro {
    Log "Limpando relatórios de erro e despejos de memória antigos..."
    $total = 0
    foreach ($p in @("$env:ProgramData\Microsoft\Windows\WER\ReportArchive", "$env:ProgramData\Microsoft\Windows\WER\ReportQueue",
                     "$env:LOCALAPPDATA\Microsoft\Windows\WER", "$env:windir\Minidump", "$env:windir\LiveKernelReports")) {
        $total += Limpar-Pasta $p
    }
    $dmp = "$env:windir\MEMORY.DMP"
    if (Test-Path $dmp) { $t = (Get-Item $dmp).Length; try { Remove-Item $dmp -Force -ErrorAction Stop; $total += $t } catch { } }
    Log ("Relatórios de erro limpos: " + (Formatar-Tamanho $total))
}

function Acao-Componentes {
    if (-not (Confirmar "Remover versões antigas de componentes do Windows (sobras de atualizações)? Pode levar alguns minutos (abre em outra janela).")) { return }
    Start-Process cmd.exe -ArgumentList "/k DISM /Online /Cleanup-Image /StartComponentCleanup"
    Log "Limpeza de componentes do Windows iniciada em outra janela."
}

function Acao-AreaTransferencia {
    [System.Windows.Forms.Clipboard]::Clear()
    Log "Área de transferência limpa."
}

function Acao-AgendarLimpeza {
    $cmd = 'Get-ChildItem $env:TEMP, $env:windir\Temp -Force -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue; Clear-RecycleBin -Force -ErrorAction SilentlyContinue'
    try {
        $acao = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -Command `"$cmd`""
        $gatilho = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At 12:00
        $config = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries
        Register-ScheduledTask -TaskName "PainelOtimizacao-LimpezaSemanal" -Action $acao -Trigger $gatilho -Settings $config -RunLevel Highest -Force -ErrorAction Stop | Out-Null
        Log "Limpeza automática agendada: todo domingo ao meio-dia (ou ao ligar o PC, se estava desligado)."
    } catch { Log ("Não foi possível agendar: " + $_.Exception.Message) }
}

function Acao-RemoverAgendamento {
    Unregister-ScheduledTask -TaskName "PainelOtimizacao-LimpezaSemanal" -Confirm:$false -ErrorAction SilentlyContinue
    Log "Limpeza automática semanal removida."
}

# --- Novas ações: Desempenho ---
function Acao-DesempenhoMaximo {
    $saida = powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61 2>$null
    $m = [regex]::Match(($saida -join " "), "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")
    if ($m.Success) {
        powercfg -setactive $m.Value
        Log "Plano 'Desempenho máximo' ativado (ideal para PC de mesa; gasta mais energia)."
    } else {
        Log "Este Windows não oferece o plano Desempenho máximo. Ativando Alto desempenho."
        Acao-AltoDesempenho
    }
}

function Acao-Hibernacao {
    if (-not (Confirmar "Desativar a hibernação? Libera vários GB no disco C:, mas desliga a 'Inicialização rápida' e a opção Hibernar. (Volta com 'Restaurar padrões')")) { return }
    powercfg -h off
    Log "Hibernação desativada; o arquivo hiberfil.sys foi removido."
}

function Acao-ReiniciarExplorer {
    Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    if (-not (Get-Process explorer -ErrorAction SilentlyContinue)) { Start-Process explorer.exe }
    Log "Explorador do Windows reiniciado (resolve barra de tarefas travada ou lenta)."
}

# --- Novas ações: Reparo e segurança ---
function Acao-VerificarDisco {
    Start-Process cmd.exe -ArgumentList "/k chkdsk C: /scan"
    Log "Verificação de erros do disco C: iniciada em outra janela (o PC continua utilizável)."
}

function Acao-Antivirus {
    Start-Process powershell.exe -ArgumentList "-NoProfile -Command `"Write-Host 'Verificação rápida do Windows Defender...'; Update-MpSignature -ErrorAction SilentlyContinue; Start-MpScan -ScanType QuickScan; Write-Host 'Concluído.'; Read-Host 'Pressione Enter para fechar'`""
    Log "Verificação rápida de vírus iniciada em outra janela (Windows Defender)."
}

function Acao-RedefinirRede {
    if (-not (Confirmar "Redefinir as configurações de internet? Use quando a internet estiver lenta ou caindo. Será preciso reiniciar o PC e, no Wi-Fi, digitar a senha de novo.")) { return }
    netsh winsock reset | Out-Null
    netsh int ip reset | Out-Null
    ipconfig /flushdns | Out-Null
    Log "Rede redefinida. Reinicie o PC para concluir."
}

function Acao-AbrirRestauracao {
    Start-Process rstrui.exe
    Log "Restauração do Sistema aberta (volta o PC a um ponto anterior)."
}

function Acao-TesteMemoria {
    Start-Process mdsched.exe
    Log "Diagnóstico de Memória do Windows aberto (o teste roda ao reiniciar)."
}

# --- Novas ações: Ferramentas ---
function Acao-AtualizarProgramas {
    if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
        Log "O winget não está instalado. Instale o 'Instalador de Aplicativo' pela Microsoft Store."
        return
    }
    Start-Process powershell.exe -ArgumentList "-NoProfile -Command `"winget upgrade --all --accept-source-agreements --accept-package-agreements; Read-Host 'Pronto. Pressione Enter para fechar'`""
    Log "Atualização de todos os programas iniciada em outra janela (winget)."
}

function Acao-Desinstalar {
    Start-Process appwiz.cpl
    Log "Lista de programas instalados aberta. Desinstale o que não usa para liberar espaço e memória."
}

function Acao-ArquivosGrandes {
    Log "Procurando arquivos acima de 500 MB na sua pasta de usuário (pode demorar)..."
    $form.Cursor = "WaitCursor"
    $grandes = Get-ChildItem $env:USERPROFILE -Recurse -File -Force -ErrorAction SilentlyContinue |
        Where-Object { $_.Length -gt 500MB } | Sort-Object Length -Descending | Select-Object -First 30 |
        Select-Object @{n="Tamanho";e={Formatar-Tamanho $_.Length}}, Name, @{n="Pasta";e={$_.DirectoryName}}, FullName
    $form.Cursor = "Default"
    if (-not $grandes) { Log "Nenhum arquivo acima de 500 MB encontrado."; return }
    Log ("Encontrados {0} arquivos grandes. Selecione um e clique OK para abrir a pasta." -f @($grandes).Count)
    $sel = $grandes | Out-GridView -Title "Arquivos grandes — selecione e clique OK para abrir a pasta" -OutputMode Single
    if ($sel) { Start-Process explorer.exe -ArgumentList "/select,`"$($sel.FullName)`"" }
}

function Acao-Bateria {
    $arq = "$env:USERPROFILE\Desktop\relatorio-bateria.html"
    powercfg /batteryreport /output "$arq" | Out-Null
    if (Test-Path $arq) { Start-Process $arq; Log "Relatório de bateria salvo na Área de Trabalho e aberto." }
    else { Log "Este PC não tem bateria (ou o relatório não pôde ser gerado)." }
}

function Acao-InfoSistema {
    $cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
    $os = Get-CimInstance Win32_OperatingSystem
    $ramGB = [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB)
    Log "----- Informações do PC -----"
    Log ("Windows: {0} ({1})" -f $os.Caption, $os.Version)
    Log ("Processador: {0} — {1} núcleos / {2} threads" -f $cpu.Name.Trim(), $cpu.NumberOfCores, $cpu.NumberOfLogicalProcessors)
    Log ("Memória RAM: {0} GB" -f $ramGB)
    Get-CimInstance Win32_VideoController | ForEach-Object { Log ("Placa de vídeo: " + $_.Name) }
    $temHD = $false
    Get-PhysicalDisk -ErrorAction SilentlyContinue | ForEach-Object {
        if ($_.MediaType -eq "HDD") { $temHD = $true }
        Log ("Disco: {0} — {1}, {2}, saúde: {3}" -f $_.FriendlyName, $_.MediaType, (Formatar-Tamanho $_.Size), $_.HealthStatus)
    }
    Log "----- Sugestões -----"
    if ($ramGB -lt 8) { Log "• Pouca memória RAM ($ramGB GB). Ir para 8 GB ou mais é o upgrade que mais acelera." }
    if ($temHD) { Log "• Há um HD (disco mecânico). Trocar por SSD deixa o Windows até 5x mais rápido." }
    if ($ramGB -ge 8 -and -not $temHD) { Log "• O hardware está bom. Mantenha o Windows e os drivers atualizados." }
}

function Acao-SaudeDisco {
    $ok = $true
    Get-PhysicalDisk -ErrorAction SilentlyContinue | ForEach-Object {
        Log ("{0}: saúde {1}, estado {2}" -f $_.FriendlyName, $_.HealthStatus, $_.OperationalStatus)
        if ($_.HealthStatus -ne "Healthy") { $ok = $false }
    }
    if ($ok) { Log "Discos saudáveis." } else { Log "ATENÇÃO: um disco apresenta problema. Faça backup dos seus arquivos o quanto antes!" }
}

function Acao-GerenciadorTarefas { Start-Process taskmgr.exe; Log "Gerenciador de Tarefas aberto." }

# --- Botão principal e abas de ferramentas ---
$abas = [ordered]@{
    "🧹 Limpeza" = @(
        @("Limpar arquivos temporários",   { Acao-Temporarios }),
        @("Esvaziar Lixeira",              { Acao-Lixeira }),
        @("Limpar cache dos navegadores",  { Acao-Navegadores }),
        @("Limpar cache de DNS",           { Acao-DNS }),
        @("Limpar cache Windows Update",   { Acao-WindowsUpdate }),
        @("Limpar cache de miniaturas",    { Acao-Miniaturas }),
        @("Limpar relatórios de erro",     { Acao-RelatoriosErro }),
        @("Limpar componentes antigos",    { Acao-Componentes }),
        @("Limpeza de Disco do Windows",   { Acao-LimpezaDisco }),
        @("Limpar área de transferência",  { Acao-AreaTransferencia }),
        @("Agendar limpeza semanal",       { Acao-AgendarLimpeza }),
        @("Remover limpeza agendada",      { Acao-RemoverAgendamento })
    )
    "🚀 Desempenho" = @(
        @("Ajustes de desempenho",         { Acao-AjustesDesempenho }),
        @("Energia: Alto desempenho",      { Acao-AltoDesempenho }),
        @("Energia: Desempenho máximo",    { Acao-DesempenhoMaximo }),
        @("Energia: Equilibrado",          { Acao-Equilibrado }),
        @("Programas na inicialização",    { Acao-Inicializacao }),
        @("Programas pesando na memória",  { Acao-Processos }),
        @("Otimizar unidade C:",           { Acao-OtimizarDisco }),
        @("Desativar hibernação",          { Acao-Hibernacao }),
        @("Reiniciar Explorador",          { Acao-ReiniciarExplorer }),
        @("↩ Restaurar padrões",           { Acao-RestaurarPadroes })
    )
    "🛠 Reparo e segurança" = @(
        @("Reparar arquivos do sistema",   { Acao-SFC }),
        @("Verificar erros do disco",      { Acao-VerificarDisco }),
        @("Saúde dos discos",              { Acao-SaudeDisco }),
        @("Verificar vírus (rápido)",      { Acao-Antivirus }),
        @("Redefinir rede/internet",       { Acao-RedefinirRede }),
        @("Teste de memória RAM",          { Acao-TesteMemoria }),
        @("Criar ponto de restauração",    { Acao-PontoRestauracao }),
        @("Abrir Restauração do Sistema",  { Acao-AbrirRestauracao })
    )
    "🧰 Ferramentas" = @(
        @("Informações e sugestões do PC", { Acao-InfoSistema }),
        @("Atualizar todos os programas",  { Acao-AtualizarProgramas }),
        @("Desinstalar programas",         { Acao-Desinstalar }),
        @("Encontrar arquivos grandes",    { Acao-ArquivosGrandes }),
        @("Relatório de bateria",          { Acao-Bateria }),
        @("Gerenciador de Tarefas",        { Acao-GerenciadorTarefas })
    )
}

$cliqueBotao = {
    $botao = $this
    $botao.Enabled = $false
    $form.Cursor = "WaitCursor"
    try { & $botao.Tag } catch { Log ("Erro: " + $_.Exception.Message) }
    $form.Cursor = "Default"
    $botao.Enabled = $true
}

function Novo-Botao($texto, $acao, $x, $y, $larg, $alt, $cor) {
    $b = New-Object System.Windows.Forms.Button
    $b.Text = $texto
    $b.TextAlign = "MiddleLeft"
    $b.Padding = New-Object System.Windows.Forms.Padding(10, 0, 0, 0)
    $b.Size = New-Object System.Drawing.Size($larg, $alt)
    $b.Location = New-Object System.Drawing.Point($x, $y)
    $b.FlatStyle = "Flat"
    $b.FlatAppearance.BorderSize = 0
    $b.BackColor = $cor
    $b.ForeColor = $corTexto
    $b.Cursor = "Hand"
    $b.Tag = $acao
    $b.Add_Click($cliqueBotao)
    return $b
}

$bTudo = Novo-Botao "⚡  OTIMIZAR TUDO  —  limpa, acelera e otimiza o PC com um clique" { Acao-Tudo } 20 188 845 46 $corDestaque
$bTudo.Font = $fonteNegr
$bTudo.TextAlign = "MiddleCenter"
$form.Controls.Add($bTudo)

$tabs = New-Object System.Windows.Forms.TabControl
$tabs.Location = New-Object System.Drawing.Point(20, 244)
$tabs.Size = New-Object System.Drawing.Size(845, 272)
$tabs.Font = $fonteNegr
$form.Controls.Add($tabs)

$colunas = 3; $larg = 268; $alt = 48; $gap = 8
foreach ($nomeAba in $abas.Keys) {
    $pg = New-Object System.Windows.Forms.TabPage
    $pg.Text = $nomeAba
    $pg.BackColor = $corFundo
    $lista = $abas[$nomeAba]
    for ($i = 0; $i -lt $lista.Count; $i++) {
        $x = 8 + ($i % $colunas) * ($larg + $gap)
        $y = 10 + [math]::Floor($i / $colunas) * ($alt + $gap)
        $b = Novo-Botao $lista[$i][0] $lista[$i][1] $x $y $larg $alt $corBotao
        $b.Font = $fonte
        $pg.Controls.Add($b)
    }
    $tabs.TabPages.Add($pg)
}

# --- Atualização dos cartões a cada 2 segundos ---
function Atualizar-Monitor {
    try {
        $cpu = [int](Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average).Average
        $cCpu.Valor.Text = "$cpu %"; $cCpu.Barra.Value = [math]::Min(100, $cpu)

        $os = Get-CimInstance Win32_OperatingSystem
        $totalRam = $os.TotalVisibleMemorySize * 1KB
        $livreRam = $os.FreePhysicalMemory * 1KB
        $pctRam = [int](100 * ($totalRam - $livreRam) / $totalRam)
        $cRam.Valor.Text = ("{0} de {1}" -f (Formatar-Tamanho ($totalRam - $livreRam)), (Formatar-Tamanho $totalRam))
        $cRam.Barra.Value = $pctRam

        $d = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'"
        $pctD = [int](100 * ($d.Size - $d.FreeSpace) / $d.Size)
        $cDisco.Valor.Text = ((Formatar-Tamanho $d.FreeSpace) + " livres")
        $cDisco.Barra.Value = $pctD

        $up = (Get-Date) - $os.LastBootUpTime
        $cTempo.Valor.Text = ("{0}d {1}h {2}min" -f $up.Days, $up.Hours, $up.Minutes)
        $cTempo.Barra.Value = [math]::Min(100, [int]($up.TotalDays / 7 * 100))
    } catch { }
}

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 2000
$timer.Add_Tick({ Atualizar-Monitor })
$form.Add_Shown({
    Atualizar-Monitor
    $timer.Start()
    Log "Painel pronto. Dica: crie um ponto de restauração antes de grandes mudanças."
    $up = (Get-Date) - (Get-CimInstance Win32_OperatingSystem).LastBootUpTime
    if ($up.TotalDays -ge 7) { Log "Seu PC está ligado há mais de 7 dias. Reiniciar pode deixá-lo mais rápido." }
})
$form.Add_FormClosing({ $timer.Stop() })

[void]$form.ShowDialog()
