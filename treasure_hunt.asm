; Treasure Hunt - Full-Featured 8086 Assembly Game (CS226L CCP | EMU8086)
#start=led_display.exe#
name "treasure_hunt"

data segment
    MAP_ROWS        db 5
    MAP_COLS        db 7
    MAP_SIZE        dw 35
    ; '#' Wall, '.' Floor, 'P' Player, '@' Portal, '*' Coin, 'X' Trap,
    ; 'M' Mystery/Mimic Chest, 'G' Patrolling Guard, 'T' Level 1 Chest
    MAP_TEMPLATE    db '#######'        ; Row 0 (0..6)
                    db '#P@*.G#'        ; Row 1 (7..13)  Portal1=(1,2), Guard=(1,5)
                    db '#.#X#.#'        ; Row 2 (14..20) Trap=(2,3), Guard patrols (2,5)
                    db '#*M@.T#'        ; Row 3 (21..27) Mimic=(3,2), Portal2=(3,3), T=(3,5)
                    db '#######'        ; Row 4 (28..34)
    GAME_MAP        db 35 dup(0)

    PLAYER_ROW      db 1
    PLAYER_COL      db 1
    GUARD_ROW       db 1
    GUARD_COL       db 5
    GUARD_DIR       db 0                ; 0=down to (2,5), 1=up to (1,5) (XOR toggle)
    MOVES_LEFT      db 15
    LIVES_LEFT      db 3
    CURRENT_LEVEL   db 1
    TREASURES_FOUND db 0
    COMBO_STREAK    db 0                ; >=2 activates SHL x2 score multiplier
    SCORE           dw 0
    HIGH_SCORE      dw 0
    INVENTORY_MASK  db 0                ; bit0=L1 Key, bit1=L2 Gem, bit2=L3 Master Key

    TORCH_MODE      db 0                ; 0=Normal, 1=Fog-of-War (XOR toggle)
    MIMIC_IS_TRAP   db 0                ; Randomized via INT 1Ah clock bit 0
    UNDO_STACK      dw 16 dup(0)        ; LIFO Undo stack (AH=row, AL=col)
    UNDO_SP         dw 0
    TMP_ROW         db 0
    TMP_COL         db 0

    ; Table-driven tile color lookup (reuses LINEAR_SEARCH_BYTE)
    TILE_CHARS      db 'P','*','T','X','#','?','G','@','M'
    TILE_COLORS     db 0Bh,0Eh,0Eh,0Ch,08h,08h,0Dh,0Ah,0Fh

    CHEST_TEMPLATE  db '3','7','2','9','5','1'
    VAULT_CHESTS    db 6 dup(0)         ; Rotated each run via INT 1Ah clock
    CHEST_COUNT     dw 6
    SECRET_CODE     db '4','2','7'
    USER_CODE       db 3 dup(0)
    MAX_CHEST_DIGIT db 0

    NEWLINE         db 0Dh,0Ah,'$'
    DIVIDER         db '========================================',0Dh,0Ah,'$'
    MSG_MENU        db '     TREASURE HUNT - 8086 ASSEMBLY',0Dh,0Ah
                    db '========================================',0Dh,0Ah
                    db ' [1] Start Game  [2] Rules  [3] Exit',0Dh,0Ah
                    db ' High Score: $'
    MSG_PROMPT_MENU db 0Dh,0Ah,' Choice (1-3): $'
    MSG_BAD_MENU    db 0Dh,0Ah,' Invalid! Press 1, 2, or 3.$'
    MSG_RULES       db '--- HOW TO PLAY ---',0Dh,0Ah
                    db 'L1 Maze : W/A/S/D move, F=Torch(+50), U=Undo, E=Scan M',0Dh,0Ah
                    db '          *=Coin @=Portal G=Guard M=Mystery/Mimic T=Chest',0Dh,0Ah
                    db 'L2 Lock : Solve AND & XOR bitwise puzzles (3 tries)',0Dh,0Ah
                    db 'L3 Vault: Find randomized max chest & 3-digit code',0Dh,0Ah
                    db 'Streak>=2 doubles points (SHL x2)! Clock randomizes runs.',0Dh,0Ah,'$'
    MSG_PRESS_KEY   db 0Dh,0Ah,'Press any key...$'
    MSG_GOODBYE     db 0Dh,0Ah,'Thanks for playing!$'

    HUD_LVL         db 'Lvl:$'
    HUD_SCORE       db ' | Scr:$'
    HUD_TREAS       db ' | Rel:$'
    HUD_LIVES       db ' | Try:$'
    HUD_STREAK      db ' | Stk:$'
    HUD_MOVES       db 'Moves:$'
    HUD_TORCH_ON    db ' | Torch:ON$'
    HUD_TORCH_OFF   db ' | Torch:OFF$'

    MSG_RADAR_HOT   db 'Radar: HOT! (1-2 steps from Chest)',0Dh,0Ah,'$'
    MSG_RADAR_WARM  db 'Radar: WARM (3-4 steps from Chest)',0Dh,0Ah,'$'
    MSG_RADAR_COLD  db 'Radar: COLD (5+ steps from Chest)',0Dh,0Ah,'$'

    MSG_L1_HDR      db '--- LEVEL 1: HIDDEN VAULT MAZE ---',0Dh,0Ah,'$'
    MSG_L1_LEGEND   db 'P=You @=Portal G=Guard M=Mystery *=Coin T=Chest',0Dh,0Ah,'$'
    MSG_L1_PROMPT   db 'W/A/S/D F=Torch U=Undo E=Scan Q=Quit: $'
    MSG_L1_BADKEY   db 0Dh,0Ah,'Invalid key! Use W/A/S/D/F/U/E/Q.$'
    MSG_L1_WALL     db 0Dh,0Ah,'Blocked by wall!$'
    MSG_L1_COIN     db 0Dh,0Ah,'Gold Coin found! (+25 pts)$'
    MSG_L1_TRAP     db 0Dh,0Ah,'TRAP hit! (-1 life, streak reset)$'
    MSG_L1_GUARD    db 0Dh,0Ah,'GUARD caught you! (-1 life, streak reset)$'
    MSG_L1_PORTAL   db 0Dh,0Ah,'PORTAL WARP! Teleported across maze!$'
    MSG_L1_M_GOLD   db 0Dh,0Ah,'MYSTERY JACKPOT! Safe gold (+75 pts)!$'
    MSG_L1_M_TRAP   db 0Dh,0Ah,'MIMIC AMBUSH! (-1 life, streak reset)$'
    MSG_SCAN_SAFE   db 0Dh,0Ah,'SCANNER: Mystery Chest M is SAFE GOLD!$'
    MSG_SCAN_MIMIC  db 0Dh,0Ah,'SCANNER: DANGER! Chest M is a MIMIC!$'
    MSG_L1_NOMOVES  db 0Dh,0Ah,'Out of moves!$'
    MSG_L1_NOUNDO   db 0Dh,0Ah,'Undo stack is empty!$'
    MSG_L1_UNDID    db 0Dh,0Ah,'Stepped back (LIFO Undo)!$'
    MSG_L1_WIN      db 0Dh,0Ah,'LEVEL 1 CLEARED! Unlocking Level 2...$'

    MSG_L2_HDR      db '--- LEVEL 2: ANCIENT CIPHER LOCK ---',0Dh,0Ah,'$'
    MSG_L2_P1       db 0Dh,0Ah,'[Puzzle 1] 1010b AND 1100b (0-9): $'
    MSG_L2_P2       db 0Dh,0Ah,'[Puzzle 2] 0111b XOR 0010b (0-9): $'
    MSG_BAD_DIGIT   db 0Dh,0Ah,'Invalid! Enter a digit (0-9).$'
    MSG_WRONG_TRY   db 0Dh,0Ah,'Wrong! Attempts left: $'
    MSG_CORRECT     db 0Dh,0Ah,'Correct! (+50 pts)$'
    MSG_L2_WIN      db 0Dh,0Ah,'LEVEL 2 CLEARED! Unlocking Level 3...$'

    MSG_L3_HDR      db '--- LEVEL 3: GUARDIAN VAULT ---',0Dh,0Ah,'$'
    MSG_L3_CHESTS   db 0Dh,0Ah,'Randomized Chests: [ $'
    MSG_L3_CHESTS2  db ']',0Dh,0Ah,'Enter LARGEST code (1-9): $'
    MSG_L3_NOTFND   db 0Dh,0Ah,'Not found (Sentinel FFh)!$'
    MSG_L3_DECOY    db 0Dh,0Ah,'Decoy chest!$'
    MSG_L3_KEYOK    db 0Dh,0Ah,'Master Key found at Chest #$'
    MSG_L3_KEYOK2   db '! (+100 pts)$'
    MSG_L3_VAULT    db 0Dh,0Ah,'Vault Clue: D1=2+2, D2=5-3, D3=4+3',0Dh,0Ah,'Enter 3-digit code: $'

    MSG_VICTORY     db '*** VICTORY! GRAND TREASURE UNLOCKED! ***',0Dh,0Ah,'$'
    MSG_GAMEOVER    db '### GAME OVER - OUT OF ATTEMPTS ###',0Dh,0Ah,'$'
    MSG_FINAL_STAT  db 0Dh,0Ah,'Final Score: $'
    MSG_BEST_STAT   db 0Dh,0Ah,'High Score : $'
    MSG_RELIC_STAT  db 0Dh,0Ah,'Relic Bits : $'
    MSG_RELIC_ALL   db ' (All 3 Relics!)$'
    MSG_RANK_LBL    db 0Dh,0Ah,'Hunter Rank: $'
    MSG_RANK_S      db 'MASTER HUNTER (S-Rank)$'
    MSG_RANK_A      db 'GOLD EXPLORER (A-Rank)$'
    MSG_RANK_B      db 'SILVER SCOUT (B-Rank)$'
    MSG_RANK_C      db 'BRONZE ROOKIE (C-Rank)$'
ends

stack segment
    dw 128 dup(0)
ends

code segment
start:
    mov ax, data
    mov ds, ax
    mov es, ax
    xor ax, ax
    out 199, ax

MAIN_MENU_LOOP:
    call CLEAR_SCREEN
    lea dx, MSG_MENU
    call PRINT_STR
    mov ax, HIGH_SCORE
    call PRINT_NUM
    call PRINT_NEWLINE

MENU_INPUT:
    lea dx, MSG_PROMPT_MENU
    call PRINT_STR
    mov ah, 01h
    int 21h
    cmp al, '1'
    je START_GAME
    cmp al, '2'
    je SHOW_RULES
    cmp al, '3'
    jne MENU_BAD
    jmp EXIT_GAME
MENU_BAD:
    lea dx, MSG_BAD_MENU
    call PRINT_STR
    jmp MENU_INPUT

SHOW_RULES:
    call CLEAR_SCREEN
    lea dx, MSG_RULES
    call MSG_PAUSE
    jmp MAIN_MENU_LOOP

START_GAME:
    call INIT_GAME
    mov CURRENT_LEVEL, 1
    call PLAY_LEVEL1
    cmp al, 1
    je DO_LEVEL2
    cmp al, 2
    jne DO_GAMEOVER
    call UPDATE_HIGH_SCORE
    jmp MAIN_MENU_LOOP

DO_LEVEL2:
    mov CURRENT_LEVEL, 2
    call PLAY_LEVEL2
    cmp al, 1
    jne DO_GAMEOVER

    mov CURRENT_LEVEL, 3
    call PLAY_LEVEL3
    cmp al, 1
    jne DO_GAMEOVER

    lea dx, MSG_VICTORY
    call SHOW_END_SCREEN
    jmp MAIN_MENU_LOOP

DO_GAMEOVER:
    lea dx, MSG_GAMEOVER
    call SHOW_END_SCREEN
    jmp MAIN_MENU_LOOP

EXIT_GAME:
    lea dx, MSG_GOODBYE
    call PRINT_STR
    mov ah, 4Ch
    int 21h

; --- INIT_GAME: Reset state, seed clock randomness (INT 1Ah), copy map ---
INIT_GAME proc
    push ax
    push cx
    push dx
    push si
    push di

    mov PLAYER_ROW, 1
    mov PLAYER_COL, 1
    mov GUARD_ROW, 1
    mov GUARD_COL, 5
    mov GUARD_DIR, 0
    mov MOVES_LEFT, 15
    mov LIVES_LEFT, 3
    mov CURRENT_LEVEL, 1
    mov TREASURES_FOUND, 0
    mov COMBO_STREAK, 0
    mov SCORE, 0
    mov INVENTORY_MASK, 0
    mov TORCH_MODE, 0
    mov UNDO_SP, 0

    mov si, offset MAP_TEMPLATE
    mov di, offset GAME_MAP
    mov cx, MAP_SIZE
    call COPY_ARRAY_BYTES

    mov si, offset CHEST_TEMPLATE
    mov di, offset VAULT_CHESTS
    mov cx, CHEST_COUNT
    call COPY_ARRAY_BYTES

    call INIT_RANDOM                    ; Randomize Mimic bit & Level 3 chests

    xor ax, ax
    out 199, ax

    pop di
    pop si
    pop dx
    pop cx
    pop ax
    ret
INIT_GAME endp

; --- INIT_RANDOM: BIOS INT 1Ah clock seed for Mimic & Chest Rotation ---
INIT_RANDOM proc
    push ax
    push bx
    push cx
    push dx
    push si

    xor ah, ah                          ; INT 1Ah AH=00h -> CX:DX clock ticks
    int 1Ah

    ; Bit 0 of DL decides Mystery Chest M (0=Gold, 1=Mimic)
    mov al, dl
    and al, 00000001b
    mov MIMIC_IS_TRAP, al

    ; Bits 1..2 of DL decide cyclic rotation count (0..3) of VAULT_CHESTS
    mov al, dl
    shr al, 1
    and al, 00000011b
    cmp al, 0
    je IR_DONE
    mov cl, al
    xor ch, ch

IR_ROT_OUTER:
    push cx
    mov si, offset VAULT_CHESTS
    mov bl, [si]                        ; Save first chest element
    mov cx, 5
IR_ROT_INNER:
    mov al, [si+1]
    mov [si], al
    inc si
    loop IR_ROT_INNER
    mov [si], bl                        ; Wrap first element to end
    pop cx
    loop IR_ROT_OUTER

IR_DONE:
    pop si
    pop dx
    pop cx
    pop bx
    pop ax
    ret
INIT_RANDOM endp

; --- COPY_ARRAY_BYTES: Copy CX bytes [SI] -> [DI] (pass-by-reference) ---
COPY_ARRAY_BYTES proc
    push ax
    push cx
    push si
    push di
CAB_LOOP:
    mov al, [si]
    mov [di], al
    inc si
    inc di
    loop CAB_LOOP
    pop di
    pop si
    pop cx
    pop ax
    ret
COPY_ARRAY_BYTES endp

; --- ADD_SCORE_STACK: Add [BP+4] (x2 via SHL if COMBO_STREAK>=2) -> Port 199 ---
ADD_SCORE_STACK proc
    push bp
    mov bp, sp
    push ax
    mov ax, [bp+4]                      ; Stack param (caller cleans ADD SP, 2)
    cmp COMBO_STREAK, 2
    jb ASS_NO_MULT
    shl ax, 1                           ; Combo multiplier x2 via shift!
ASS_NO_MULT:
    add SCORE, ax
    mov ax, SCORE
    out 199, ax
    pop ax
    pop bp
    ret
ADD_SCORE_STACK endp

; --- UPDATE_HIGH_SCORE: Unsigned max check (JBE) ---
UPDATE_HIGH_SCORE proc
    push ax
    mov ax, SCORE
    cmp ax, HIGH_SCORE
    jbe UHS_DONE
    mov HIGH_SCORE, ax
UHS_DONE:
    pop ax
    ret
UPDATE_HIGH_SCORE endp

; --- ABS_DIFF: Unsigned |AL - BL| -> AL ---
ABS_DIFF proc
    push bx
    cmp al, bl
    jae AD_SUB
    xchg al, bl
AD_SUB:
    sub al, bl
    pop bx
    ret
ABS_DIFF endp

; --- GET_MAP_PTR: BH=row, BL=col -> SI=&GAME_MAP[row*7+col] ---
GET_MAP_PTR proc
    push ax
    push cx
    mov al, bh
    mov cl, MAP_COLS
    mul cl
    mov cl, bl
    xor ch, ch
    add ax, cx
    mov si, offset GAME_MAP
    add si, ax
    pop cx
    pop ax
    ret
GET_MAP_PTR endp

; --- MOVE_GUARD: Patrols G between (1,5) & (2,5) via XOR GUARD_DIR, 1 ---
MOVE_GUARD proc
    push ax
    push bx
    push dx
    push si

    ; Erase current 'G' only if player isn't standing there
    mov bh, GUARD_ROW
    mov bl, GUARD_COL
    call GET_MAP_PTR
    cmp byte ptr [si], 'G'
    jne MG_CALC
    mov byte ptr [si], '.'

MG_CALC:
    cmp GUARD_DIR, 0
    je MG_DOWN
    dec GUARD_ROW
    jmp MG_FLIP
MG_DOWN:
    inc GUARD_ROW
MG_FLIP:
    xor GUARD_DIR, 1                    ; Toggle patrol direction 0 <-> 1

    mov bh, GUARD_ROW
    mov bl, GUARD_COL
    call GET_MAP_PTR
    cmp byte ptr [si], 'P'
    je MG_HIT_PLAYER
    mov byte ptr [si], 'G'
    jmp MG_DONE

MG_HIT_PLAYER:
    call PLAY_BEEP
    dec LIVES_LEFT
    mov COMBO_STREAK, 0
    lea dx, MSG_L1_GUARD
    call MSG_PAUSE

MG_DONE:
    pop si
    pop dx
    pop bx
    pop ax
    ret
MOVE_GUARD endp

; --- SHOW_RADAR: Manhattan distance to Chest (3,5) -> HOT/WARM/COLD ---
SHOW_RADAR proc
    push ax
    push bx
    push cx
    push dx
    mov al, PLAYER_ROW
    mov bl, 3
    call ABS_DIFF
    mov cl, al
    mov al, PLAYER_COL
    mov bl, 5
    call ABS_DIFF
    add al, cl
    cmp al, 2
    jbe SR_HOT
    cmp al, 4
    jbe SR_WARM
    lea dx, MSG_RADAR_COLD
    jmp SR_PRINT
SR_HOT:
    lea dx, MSG_RADAR_HOT
    jmp SR_PRINT
SR_WARM:
    lea dx, MSG_RADAR_WARM
SR_PRINT:
    call PRINT_STR
    pop dx
    pop cx
    pop bx
    pop ax
    ret
SHOW_RADAR endp

; --- PUSH_UNDO: Push (PLAYER_ROW, PLAYER_COL) to UNDO_STACK ([BX+SI]) ---
PUSH_UNDO proc
    push ax
    push bx
    push si
    mov bx, UNDO_SP
    cmp bx, 32
    jae PU_DONE
    mov ah, PLAYER_ROW
    mov al, PLAYER_COL
    mov si, offset UNDO_STACK
    mov [bx+si], ax
    add UNDO_SP, 2
PU_DONE:
    pop si
    pop bx
    pop ax
    ret
PUSH_UNDO endp

; --- DO_UNDO: Pop previous pos from UNDO_STACK -> AL=1 ok, 0 empty ---
DO_UNDO proc
    push bx
    push si
    cmp UNDO_SP, 0
    je DU_EMPTY
    mov bh, PLAYER_ROW
    mov bl, PLAYER_COL
    call GET_MAP_PTR
    mov byte ptr [si], '.'
    sub UNDO_SP, 2
    mov bx, UNDO_SP
    mov si, offset UNDO_STACK
    mov ax, [bx+si]
    mov PLAYER_ROW, ah
    mov PLAYER_COL, al
    mov bh, ah
    mov bl, al
    call GET_MAP_PTR
    mov byte ptr [si], 'P'
    mov al, 1
    jmp DU_DONE
DU_EMPTY:
    xor al, al
DU_DONE:
    pop si
    pop bx
    ret
DO_UNDO endp

; --- PLAY_LEVEL1: Maze + Guard + Portals + Mimic/Scan + Torch + Radar + Undo ---
PLAY_LEVEL1 proc
    push bx
    push dx
    push si

L1_LOOP:
    cmp LIVES_LEFT, 0
    jne L1_CHK_MOVES
    jmp L1_FAIL
L1_CHK_MOVES:
    cmp MOVES_LEFT, 0
    jne L1_SHOW
    lea dx, MSG_L1_NOMOVES
    call MSG_PAUSE
    jmp L1_FAIL

L1_SHOW:
    lea dx, MSG_L1_HDR
    call DRAW_LEVEL_HUD
    lea dx, HUD_MOVES
    call PRINT_STR
    mov al, MOVES_LEFT
    call PRINT_BYTE
    cmp TORCH_MODE, 1
    je L1_TORCH_LBL
    lea dx, HUD_TORCH_OFF
    jmp L1_PRINT_TLBL
L1_TORCH_LBL:
    lea dx, HUD_TORCH_ON
L1_PRINT_TLBL:
    call PRINT_STR
    call PRINT_NEWLINE
    call SHOW_RADAR
    lea dx, MSG_L1_LEGEND
    call PRINT_STR
    call DRAW_MAP
    lea dx, MSG_L1_PROMPT
    call PRINT_STR

    mov ah, 01h
    int 21h
    cmp al, 'a'
    jb L1_KEYS
    cmp al, 'z'
    ja L1_KEYS
    and al, 11011111b                   ; Bitwise AND -> uppercase

L1_KEYS:
    mov bh, PLAYER_ROW
    mov bl, PLAYER_COL
    cmp al, 'W'
    jne L1_K1
    dec bh
    jmp L1_MOVE
L1_K1:
    cmp al, 'S'
    jne L1_K2
    inc bh
    jmp L1_MOVE
L1_K2:
    cmp al, 'A'
    jne L1_K3
    dec bl
    jmp L1_MOVE
L1_K3:
    cmp al, 'D'
    jne L1_K4
    inc bl
    jmp L1_MOVE
L1_K4:
    cmp al, 'F'
    jne L1_K5
    jmp L1_TOGGLE_TORCH
L1_K5:
    cmp al, 'U'
    jne L1_K6
    jmp L1_UNDO_MOVE
L1_K6:
    cmp al, 'E'
    jne L1_K7
    jmp L1_SCAN_MIMIC
L1_K7:
    cmp al, 'Q'
    jne L1_BADKEY
    jmp L1_QUIT

L1_BADKEY:
    lea dx, MSG_L1_BADKEY
    call MSG_PAUSE
    jmp L1_LOOP

L1_TOGGLE_TORCH:
    xor TORCH_MODE, 1
    call PLAY_BEEP
    jmp L1_LOOP

L1_UNDO_MOVE:
    call DO_UNDO
    cmp al, 1
    je L1_UNDO_OK
    lea dx, MSG_L1_NOUNDO
    call MSG_PAUSE
    jmp L1_LOOP
L1_UNDO_OK:
    call PLAY_BEEP
    lea dx, MSG_L1_UNDID
    call MSG_PAUSE
    jmp L1_LOOP

L1_SCAN_MIMIC:
    dec MOVES_LEFT                      ; Echo Scan costs 1 move
    call PLAY_BEEP
    mov al, MIMIC_IS_TRAP
    and al, 00000001b                   ; Test bit 0 -> ZF
    jz L1_SCAN_OK
    lea dx, MSG_SCAN_MIMIC
    call MSG_PAUSE
    jmp L1_LOOP
L1_SCAN_OK:
    lea dx, MSG_SCAN_SAFE
    call MSG_PAUSE
    jmp L1_LOOP

L1_MOVE:
    call GET_MAP_PTR
    mov dl, [si]
    cmp dl, '#'
    jne L1_NOT_WALL
    call PLAY_BEEP
    lea dx, MSG_L1_WALL
    call MSG_PAUSE
    jmp L1_LOOP

L1_NOT_WALL:
    call PUSH_UNDO
    dec MOVES_LEFT

    ; Handle Portal '@' without overwriting portal tiles!
    cmp dl, '@'
    jne L1_NORMAL_STEP
    jmp L1_PORTAL_WARP

L1_NORMAL_STEP:
    ; Normal step: erase old 'P' and move to target (BH, BL)
    push bx
    push si
    push dx
    mov bh, PLAYER_ROW
    mov bl, PLAYER_COL
    call GET_MAP_PTR
    mov byte ptr [si], '.'
    pop dx
    pop si
    pop bx
    mov PLAYER_ROW, bh
    mov PLAYER_COL, bl
    mov byte ptr [si], 'P'

    cmp dl, '*'
    jne L1_CHK_TRAP
    jmp L1_COIN
L1_CHK_TRAP:
    cmp dl, 'X'
    jne L1_CHK_GUARD
    jmp L1_TRAP
L1_CHK_GUARD:
    cmp dl, 'G'
    jne L1_CHK_MYST
    jmp L1_HIT_GUARD
L1_CHK_MYST:
    cmp dl, 'M'
    jne L1_CHK_WIN
    jmp L1_MYSTERY
L1_CHK_WIN:
    cmp dl, 'T'
    jne L1_STEP_END
    jmp L1_WIN
L1_STEP_END:
    call MOVE_GUARD
    jmp L1_LOOP

L1_PORTAL_WARP:
    ; Erase old 'P'
    push bx
    mov bh, PLAYER_ROW
    mov bl, PLAYER_COL
    call GET_MAP_PTR
    mov byte ptr [si], '.'
    pop bx
    ; Portal1 (1,2) -> warp to (3,4); Portal2 (3,3) -> warp to (1,1)
    cmp bh, 1
    jne L1_WARP_TO_START
    mov bh, 3
    mov bl, 4
    jmp L1_DO_WARP
L1_WARP_TO_START:
    mov bh, 1
    mov bl, 1
L1_DO_WARP:
    mov PLAYER_ROW, bh
    mov PLAYER_COL, bl
    call GET_MAP_PTR
    mov byte ptr [si], 'P'
    call PLAY_BEEP
    lea dx, MSG_L1_PORTAL
    call MSG_PAUSE
    call MOVE_GUARD
    jmp L1_LOOP

L1_COIN:
    call PLAY_BEEP
    inc TREASURES_FOUND
    inc COMBO_STREAK
    mov ax, 25
    push ax
    call ADD_SCORE_STACK
    add sp, 2
    lea dx, MSG_L1_COIN
    call MSG_PAUSE
    call MOVE_GUARD
    jmp L1_LOOP

L1_TRAP:
    call PLAY_BEEP
    dec LIVES_LEFT
    mov COMBO_STREAK, 0
    lea dx, MSG_L1_TRAP
    call MSG_PAUSE
    call MOVE_GUARD
    jmp L1_LOOP

L1_HIT_GUARD:
    call PLAY_BEEP
    dec LIVES_LEFT
    mov COMBO_STREAK, 0
    lea dx, MSG_L1_GUARD
    call MSG_PAUSE
    jmp L1_LOOP

L1_MYSTERY:
    call PLAY_BEEP
    cmp MIMIC_IS_TRAP, 0
    jne L1_MIMIC_TRAP
    inc TREASURES_FOUND
    inc COMBO_STREAK
    mov ax, 75
    push ax
    call ADD_SCORE_STACK
    add sp, 2
    lea dx, MSG_L1_M_GOLD
    call MSG_PAUSE
    call MOVE_GUARD
    jmp L1_LOOP
L1_MIMIC_TRAP:
    dec LIVES_LEFT
    mov COMBO_STREAK, 0
    lea dx, MSG_L1_M_TRAP
    call MSG_PAUSE
    call MOVE_GUARD
    jmp L1_LOOP

L1_WIN:
    call PLAY_BEEP
    or INVENTORY_MASK, 00000001b
    inc TREASURES_FOUND
    inc COMBO_STREAK
    mov al, MOVES_LEFT
    mov bl, al
    shl al, 1
    shl al, 1
    add al, bl                          ; Shift-and-add: MOVES_LEFT * 5
    xor ah, ah
    add ax, 100
    cmp TORCH_MODE, 1
    jne L1_NO_TBONUS
    add ax, 50
L1_NO_TBONUS:
    push ax
    call ADD_SCORE_STACK
    add sp, 2
    lea dx, MSG_L1_WIN
    call MSG_PAUSE
    mov al, 1
    jmp L1_DONE

L1_QUIT:
    mov al, 2
    jmp L1_DONE
L1_FAIL:
    xor al, al
L1_DONE:
    pop si
    pop dx
    pop bx
    ret
PLAY_LEVEL1 endp

; --- PRINT_COLOR_CHAR: DL=char, BL=color attr via BIOS INT 10h ---
PRINT_COLOR_CHAR proc
    push ax
    push bx
    push cx
    push dx
    mov al, dl
    xor bh, bh
    mov cx, 1
    mov ah, 09h
    int 10h
    mov ah, 03h
    int 10h
    inc dl
    mov ah, 02h
    int 10h
    pop dx
    pop cx
    pop bx
    pop ax
    ret
PRINT_COLOR_CHAR endp

; --- DRAW_MAP: Colorized 5x7 grid via table lookup + Torch Fog ---
DRAW_MAP proc
    push ax
    push bx
    push cx
    push dx
    push si
    mov si, offset GAME_MAP
    mov TMP_ROW, 0

DM_ROW:
    mov TMP_COL, 0
    mov cl, MAP_COLS
    xor ch, ch

DM_COL:
    mov dl, [si]
    cmp TORCH_MODE, 1
    jne DM_COLOR
    mov al, TMP_ROW
    mov bl, PLAYER_ROW
    call ABS_DIFF
    cmp al, 1
    ja DM_FOG
    mov al, TMP_COL
    mov bl, PLAYER_COL
    call ABS_DIFF
    cmp al, 1
    jbe DM_COLOR
DM_FOG:
    mov dl, '?'

DM_COLOR:
    push si
    push cx
    mov al, dl
    mov si, offset TILE_CHARS
    mov cx, 9
    call LINEAR_SEARCH_BYTE             ; Table lookup across all 9 tile types
    mov bl, 07h
    cmp bh, 0FFh
    je DM_COLOR_OK
    mov bl, bh
    xor bh, bh
    mov si, offset TILE_COLORS
    mov bl, [bx+si]
DM_COLOR_OK:
    pop cx
    pop si

    call PRINT_COLOR_CHAR
    mov dl, ' '
    mov ah, 02h
    int 21h
    inc si
    inc TMP_COL
    dec cx
    jz DM_ROW_END
    jmp DM_COL

DM_ROW_END:
    call PRINT_NEWLINE
    inc TMP_ROW
    mov al, TMP_ROW
    cmp al, MAP_ROWS
    jae DM_DONE
    jmp DM_ROW

DM_DONE:
    pop si
    pop dx
    pop cx
    pop bx
    pop ax
    ret
DRAW_MAP endp

; --- ASK_BIT_PUZZLE: DX=prompt, BL=expected ASCII -> AL=1 win, 0 fail ---
ASK_BIT_PUZZLE proc
    push dx
ABP_LOOP:
    push dx
    lea dx, MSG_L2_HDR
    call DRAW_LEVEL_HUD
    pop dx
    call PRINT_STR
    mov ah, 01h
    int 21h
    cmp al, '0'
    jb ABP_BAD
    cmp al, '9'
    ja ABP_BAD
    cmp al, bl
    je ABP_OK
    call CONSUME_ATTEMPT
    cmp al, 0
    jne ABP_LOOP
    jmp ABP_DONE
ABP_BAD:
    push dx
    lea dx, MSG_BAD_DIGIT
    call MSG_PAUSE
    pop dx
    jmp ABP_LOOP
ABP_OK:
    call PLAY_BEEP
    inc COMBO_STREAK
    mov al, 1
ABP_DONE:
    pop dx
    ret
ASK_BIT_PUZZLE endp

; --- PLAY_LEVEL2: Dynamic AND & XOR puzzles with 3 attempts ---
PLAY_LEVEL2 proc
    push bx
    push dx
    mov LIVES_LEFT, 3

    mov bl, 00001010b
    and bl, 00001100b                   ; 1010b AND 1100b = 8
    add bl, '0'
    lea dx, MSG_L2_P1
    call ASK_BIT_PUZZLE
    cmp al, 1
    je L2_P1_OK
    jmp L2_FAIL
L2_P1_OK:
    mov ax, 50
    push ax
    call ADD_SCORE_STACK
    add sp, 2
    lea dx, MSG_CORRECT
    call MSG_PAUSE

    mov bl, 00000111b
    xor bl, 00000010b                   ; 0111b XOR 0010b = 5
    add bl, '0'
    lea dx, MSG_L2_P2
    call ASK_BIT_PUZZLE
    cmp al, 1
    je L2_P2_OK
    jmp L2_FAIL
L2_P2_OK:
    or INVENTORY_MASK, 00000010b
    inc TREASURES_FOUND
    mov ax, 100
    push ax
    call ADD_SCORE_STACK
    add sp, 2
    lea dx, MSG_L2_WIN
    call MSG_PAUSE
    mov al, 1
    jmp L2_DONE
L2_FAIL:
    xor al, al
L2_DONE:
    pop dx
    pop bx
    ret
PLAY_LEVEL2 endp

; --- PRINT_CHEST_LIST: Prints live randomized VAULT_CHESTS array ---
PRINT_CHEST_LIST proc
    push ax
    push cx
    push dx
    push si
    lea dx, MSG_L3_CHESTS
    call PRINT_STR
    mov si, offset VAULT_CHESTS
    mov cx, CHEST_COUNT
PCL_LOOP:
    mov dl, [si]
    mov ah, 02h
    int 21h
    mov dl, ' '
    int 21h
    inc si
    loop PCL_LOOP
    lea dx, MSG_L3_CHESTS2
    call PRINT_STR
    pop si
    pop dx
    pop cx
    pop ax
    ret
PRINT_CHEST_LIST endp

; --- PLAY_LEVEL3: Randomized Max + Linear Search (FFh) + 3-digit vault ---
PLAY_LEVEL3 proc
    push bx
    push cx
    push dx
    push si
    push di
    mov LIVES_LEFT, 3

    mov si, offset VAULT_CHESTS
    mov cx, CHEST_COUNT
    call FIND_MAX_BYTE
    mov MAX_CHEST_DIGIT, al

L3_A_LOOP:
    lea dx, MSG_L3_HDR
    call DRAW_LEVEL_HUD
    call PRINT_CHEST_LIST
    mov ah, 01h
    int 21h
    cmp al, '1'
    jb L3_A_BAD
    cmp al, '9'
    jbe L3_A_SEARCH
L3_A_BAD:
    lea dx, MSG_BAD_DIGIT
    call MSG_PAUSE
    jmp L3_A_LOOP

L3_A_SEARCH:
    mov si, offset VAULT_CHESTS
    mov cx, CHEST_COUNT
    call LINEAR_SEARCH_BYTE
    cmp bh, 0FFh
    jne L3_A_FOUND
    lea dx, MSG_L3_NOTFND
    call PRINT_STR
    jmp L3_A_MISS
L3_A_FOUND:
    cmp al, MAX_CHEST_DIGIT
    je L3_A_WIN
    lea dx, MSG_L3_DECOY
    call PRINT_STR
L3_A_MISS:
    call CONSUME_ATTEMPT
    cmp al, 0
    jne L3_A_RETRY
    jmp L3_FAIL
L3_A_RETRY:
    jmp L3_A_LOOP

L3_A_WIN:
    call PLAY_BEEP
    or INVENTORY_MASK, 00000100b
    inc TREASURES_FOUND
    inc COMBO_STREAK
    mov ax, 100
    push ax
    call ADD_SCORE_STACK
    add sp, 2
    lea dx, MSG_L3_KEYOK
    call PRINT_STR
    mov al, bh
    inc al
    call PRINT_BYTE
    lea dx, MSG_L3_KEYOK2
    call MSG_PAUSE

L3_B_LOOP:
    lea dx, MSG_L3_HDR
    call DRAW_LEVEL_HUD
    lea dx, MSG_L3_VAULT
    call PRINT_STR
    mov di, offset USER_CODE
    mov cx, 3
L3_READ:
    mov ah, 01h
    int 21h
    cmp al, '0'
    jb L3_B_BAD
    cmp al, '9'
    jbe L3_B_STORE
L3_B_BAD:
    lea dx, MSG_BAD_DIGIT
    call MSG_PAUSE
    jmp L3_B_LOOP
L3_B_STORE:
    mov [di], al
    inc di
    loop L3_READ

    mov si, offset SECRET_CODE
    mov di, offset USER_CODE
    mov cx, 3
L3_CMP:
    mov al, [si]
    cmp al, [di]
    jne L3_B_WRONG
    inc si
    inc di
    loop L3_CMP

    call PLAY_BEEP
    inc TREASURES_FOUND
    inc COMBO_STREAK
    mov ax, 200
    push ax
    call ADD_SCORE_STACK
    add sp, 2
    mov al, 1
    jmp L3_DONE

L3_B_WRONG:
    call CONSUME_ATTEMPT
    cmp al, 0
    je L3_FAIL
    jmp L3_B_LOOP
L3_FAIL:
    xor al, al
L3_DONE:
    pop di
    pop si
    pop dx
    pop cx
    pop bx
    ret
PLAY_LEVEL3 endp

; --- FIND_MAX_BYTE: SI=array, CX=len -> AL=max unsigned byte ---
FIND_MAX_BYTE proc
    push cx
    push si
    mov al, [si]
    inc si
    dec cx
    jz FMB_DONE
FMB_LOOP:
    cmp [si], al
    jbe FMB_NEXT
    mov al, [si]
FMB_NEXT:
    inc si
    loop FMB_LOOP
FMB_DONE:
    pop si
    pop cx
    ret
FIND_MAX_BYTE endp

; --- LINEAR_SEARCH_BYTE: SI=array, CX=len, AL=target -> BH=idx/FFh ---
LINEAR_SEARCH_BYTE proc
    push cx
    push dx
    push si
    mov bh, 0FFh
    xor dl, dl
LSB_LOOP:
    cmp [si], al
    jne LSB_NEXT
    cmp bh, 0FFh
    jne LSB_NEXT
    mov bh, dl
LSB_NEXT:
    inc si
    inc dl
    loop LSB_LOOP
    pop si
    pop dx
    pop cx
    ret
LINEAR_SEARCH_BYTE endp

; --- CONSUME_ATTEMPT: Beep, reset streak, dec LIVES_LEFT -> AL=LIVES_LEFT ---
CONSUME_ATTEMPT proc
    push dx
    call PLAY_BEEP
    mov COMBO_STREAK, 0
    dec LIVES_LEFT
    lea dx, MSG_WRONG_TRY
    call PRINT_STR
    mov al, LIVES_LEFT
    call PRINT_BYTE
    call WAIT_KEY
    mov al, LIVES_LEFT
    pop dx
    ret
CONSUME_ATTEMPT endp

; --- PRINT_BIN8: Prints AL in 8-bit binary via SHL + Carry Flag ---
PRINT_BIN8 proc
    push ax
    push bx
    push cx
    push dx
    mov bl, al
    mov cx, 8
PB8_LOOP:
    shl bl, 1
    jc PB8_ONE
    mov dl, '0'
    jmp PB8_OUT
PB8_ONE:
    mov dl, '1'
PB8_OUT:
    mov ah, 02h
    int 21h
    loop PB8_LOOP
    mov dl, 'b'
    mov ah, 02h
    int 21h
    pop dx
    pop cx
    pop bx
    pop ax
    ret
PRINT_BIN8 endp

; --- PRINT_RANK: Unsigned SCORE range check -> S / A / B / C Hunter Rank ---
PRINT_RANK proc
    push ax
    push dx
    lea dx, MSG_RANK_LBL
    call PRINT_STR
    mov ax, SCORE
    cmp ax, 700
    jae PR_S
    cmp ax, 450
    jae PR_A
    cmp ax, 200
    jae PR_B
    lea dx, MSG_RANK_C
    jmp PR_OUT
PR_S:
    lea dx, MSG_RANK_S
    jmp PR_OUT
PR_A:
    lea dx, MSG_RANK_A
    jmp PR_OUT
PR_B:
    lea dx, MSG_RANK_B
PR_OUT:
    call PRINT_STR
    pop dx
    pop ax
    ret
PRINT_RANK endp

; --- DRAW_LEVEL_HUD: Clear screen, print header [DX] + HUD ---
DRAW_LEVEL_HUD proc
    push ax
    push dx
    call CLEAR_SCREEN
    call PRINT_STR
    lea dx, HUD_LVL
    call PRINT_STR
    mov al, CURRENT_LEVEL
    call PRINT_BYTE
    lea dx, HUD_SCORE
    call PRINT_STR
    mov ax, SCORE
    call PRINT_NUM
    lea dx, HUD_TREAS
    call PRINT_STR
    mov al, INVENTORY_MASK
    call PRINT_BIN8
    lea dx, HUD_LIVES
    call PRINT_STR
    mov al, LIVES_LEFT
    call PRINT_BYTE
    lea dx, HUD_STREAK
    call PRINT_STR
    mov al, COMBO_STREAK
    call PRINT_BYTE
    call PRINT_NEWLINE
    lea dx, DIVIDER
    call PRINT_STR
    pop dx
    pop ax
    ret
DRAW_LEVEL_HUD endp

; --- SHOW_END_SCREEN: High Score, Relic Bits & Hunter Rank summary ---
SHOW_END_SCREEN proc
    push ax
    push dx
    call UPDATE_HIGH_SCORE
    call CLEAR_SCREEN
    call PRINT_STR
    lea dx, MSG_FINAL_STAT
    call PRINT_STR
    mov ax, SCORE
    call PRINT_NUM
    lea dx, MSG_BEST_STAT
    call PRINT_STR
    mov ax, HIGH_SCORE
    call PRINT_NUM
    lea dx, MSG_RELIC_STAT
    call PRINT_STR
    mov al, INVENTORY_MASK
    call PRINT_BIN8
    mov al, INVENTORY_MASK
    and al, 00000111b
    cmp al, 00000111b
    jne SES_RANK
    lea dx, MSG_RELIC_ALL
    call PRINT_STR
SES_RANK:
    call PRINT_RANK
    call PRINT_NEWLINE
    call WAIT_KEY
    pop dx
    pop ax
    ret
SHOW_END_SCREEN endp

; --- PRINT_BYTE: Prints unsigned 8-bit AL ---
PRINT_BYTE proc
    push ax
    xor ah, ah
    call PRINT_NUM
    pop ax
    ret
PRINT_BYTE endp

; --- PRINT_NUM: Prints unsigned 16-bit AX using Stack LIFO ---
PRINT_NUM proc
    push ax
    push bx
    push cx
    push dx
    mov bx, 10
    xor cx, cx
    cmp ax, 0
    jne PN_DIV
    mov dl, '0'
    mov ah, 02h
    int 21h
    jmp PN_DONE
PN_DIV:
    xor dx, dx
    div bx
    push dx
    inc cx
    cmp ax, 0
    jne PN_DIV
PN_OUT:
    pop dx
    add dl, '0'
    mov ah, 02h
    int 21h
    loop PN_OUT
PN_DONE:
    pop dx
    pop cx
    pop bx
    pop ax
    ret
PRINT_NUM endp

PLAY_BEEP proc
    push ax
    push dx
    mov dl, 07h
    mov ah, 02h
    int 21h
    pop dx
    pop ax
    ret
PLAY_BEEP endp

CLEAR_SCREEN proc
    push ax
    mov ax, 0003h
    int 10h
    pop ax
    ret
CLEAR_SCREEN endp

PRINT_STR proc
    push ax
    mov ah, 09h
    int 21h
    pop ax
    ret
PRINT_STR endp

PRINT_NEWLINE proc
    push dx
    lea dx, NEWLINE
    call PRINT_STR
    pop dx
    ret
PRINT_NEWLINE endp

WAIT_KEY proc
    push ax
    push dx
    lea dx, MSG_PRESS_KEY
    call PRINT_STR
    mov ah, 07h
    int 21h
    pop dx
    pop ax
    ret
WAIT_KEY endp

MSG_PAUSE proc
    call PRINT_STR
    call WAIT_KEY
    ret
MSG_PAUSE endp

ends
end start
