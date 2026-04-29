declare var process: any;

// Functie ca sa scot un numar random intre min si max
function getRandomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

export interface IAbility {
    name: string;
    modifyAttack(baseAttack: number, charName: string, addLog: (msg: string) => void): number;
    modifyDefense(incomingDamage: number, charName: string, addLog: (msg: string) => void): number;
    checkPostDamage(character: Character, addLog: (msg: string) => void): void;
}

//Am facut clasa abstracta ca sa nu scriu de 3 ori 
//25% sansa de activare la fiecare abilitate in parte.
abstract class BaseAbility implements IAbility {
    abstract name: string;
    
    protected shouldActivate(): boolean {
        return Math.random() < 0.25; 
    }

    // Metode default care nu modifica valorile daca nu sunt suprascrise in clasele derivate
    modifyAttack(baseAttack: number, charName: string, addLog: (msg: string) => void): number { return baseAttack; }
    modifyDefense(incomingDamage: number, charName: string, addLog: (msg: string) => void): number { return incomingDamage; }
    checkPostDamage(character: Character, addLog: (msg: string) => void): void {}
}

class DamageReduction extends BaseAbility {
    name = "Damage Reduction";
    modifyDefense(incomingDamage: number, charName: string, addLog: (msg: string) => void): number {
        if (incomingDamage > 0 && this.shouldActivate()) {
            addLog(charName + " activates " + this.name);
            return Math.floor(incomingDamage / 2); // Ia doar jumatate din damage
        }
        return incomingDamage;
    }
}

class PowerStrike extends BaseAbility {
    name = "Power Strike";
    modifyAttack(baseAttack: number, charName: string, addLog: (msg: string) => void): number {
        if (this.shouldActivate()) {
            addLog(charName + " activates " + this.name);
            return Math.floor(baseAttack * 1.5); // Primeste un boost de 50% la atac.
        }
        return baseAttack;
    }
}

class SecondWind extends BaseAbility {
    name = "Second Wind";
    checkPostDamage(character: Character, addLog: (msg: string) => void): void {
        if (character.health < 30 && this.shouldActivate()) {
            addLog(character.name + " activates " + this.name);
            character.health += 5; // Heal daca e sub 30 HP
        }
    }
}

// Vector cu abilitati.
const availableAbilities = [DamageReduction, PowerStrike, SecondWind];

function assignRandomAbility(): IAbility {
    const randomIndex = Math.floor(Math.random() * availableAbilities.length);
    const AbilityClass = availableAbilities[randomIndex] as any;
    return new AbilityClass();
}

class Character {
    name: string;
    health: number;
    attackPower: number;
    defensePower: number;
    ability: IAbility;

    constructor(name: string) {
        this.name = name;
        this.health = 100;
        this.attackPower = getRandomInt(15, 20);
        this.defensePower = getRandomInt(10, 15);
        this.ability = assignRandomAbility();
    }

    isAlive(): boolean {
        return this.health > 0;
    }
}

class GameManager {
    char1: Character;
    char2: Character;
    isSilent: boolean;
    assignAbilityPerRound: boolean;

    // Am adaugat isSilent ca sa pot rula simularea de 1000 de ori fara sa spameze consola cu texte
    constructor(isSilent: boolean = false, assignAbilityPerRound: boolean = false) {
        this.char1 = new Character("Character 1");
        this.char2 = new Character("Character 2");
        this.isSilent = isSilent;
        this.assignAbilityPerRound = assignAbilityPerRound;
    }

    private printMsg(msg: string) {
        if (!this.isSilent) {
            console.log(msg);
        }
    }

    startGame(): string {
        this.printMsg(`${this.char1.name}: attack=${this.char1.attackPower}, defense=${this.char1.defensePower}`);
        this.printMsg(`${this.char2.name}: attack=${this.char2.attackPower}, defense=${this.char2.defensePower}\n`);

        let char1Turn = Math.random() < 0.5; // Random cine incepe
        let currentRound = 1;

        while (this.char1.isAlive() && this.char2.isAlive()) {
            let currentAttacker = char1Turn ? this.char1 : this.char2;
            let currentDefender = char1Turn ? this.char2 : this.char1;

            this.executeRound(currentAttacker, currentDefender, currentRound);

            char1Turn = !char1Turn; // Schimbam tura
            currentRound++;
        }

        let winnerName = this.char1.isAlive() ? this.char1.name : this.char2.name;
        this.printMsg(`\n${winnerName} won!`);
        return winnerName;
    }

    private executeRound(attacker: Character, defender: Character, roundNum: number) {
        // Cerinta optionala cu abilitati diferite in fiecare runda.
        if (this.assignAbilityPerRound) {
            attacker.ability = assignRandomAbility();
            defender.ability = assignRandomAbility();
        }

        this.printMsg(`Round ${roundNum}:`);
        this.printMsg(`${attacker.name} attacks`);

        // Afisez log-urile cu abilitatilor ca in cerinta, bagandu-le intr-un vector.
        let logs: string[] = [];
        const saveLog = (msg: string) => logs.push(msg);

        // Calcul atac
        let modifiedAttack = attacker.ability.modifyAttack(attacker.attackPower, attacker.name, saveLog);
        
        // Calcul damage
        // Am pus Math.max(0) ca damage-ul sa nu dea pe minus daca apararea e mai mare decat atacul.
        let rawDamage = Math.max(0, modifiedAttack - defender.defensePower);
        
        // Calcul aparare
        let actualDamage = defender.ability.modifyDefense(rawDamage, defender.name, saveLog);
        defender.health -= actualDamage;

        // Verificam abilitati care se activeaza dupa hit (ca Second Wind)
        defender.ability.checkPostDamage(defender, saveLog);

        // Afisare
        if (logs.length === 0) {
            this.printMsg("No ability activated");
        } else {
            for (let i = 0; i < logs.length; i++) {
                this.printMsg(logs[i] as string);
            }
        }

        this.printMsg(`${defender.name} has ${defender.health} health\n`);
    }
}

// Citesc parametrii de rulare din terminal pt cerintele optionale
const myArgs = process.argv.slice(2);
let runsCount = 1;
let perRoundMode = false;

for (let i = 0; i < myArgs.length; i++) {
    let arg = myArgs[i];
    if (arg.startsWith("--simulate=")) {
        let parts = arg.split("=");
        runsCount = parseInt(parts[1] || "1");
    }
    if (arg === "--per-round") {
        perRoundMode = true;
    }
}

if (runsCount > 1) {
    // Aici se executa daca vrem sa simulam de ex de 1000 de ori
    console.log(`Running simulation ${runsCount} times... (Per Round Abilities: ${perRoundMode})`);
    let p1Wins = 0;
    let p2Wins = 0;

    for (let i = 0; i < runsCount; i++) {
        let game = new GameManager(true, perRoundMode);
        let winner = game.startGame();
        if (winner === "Character 1") {
            p1Wins++;
        } else {
            p2Wins++;
        }
    }

    console.log(`\n--- Simulation Results ---`);
    console.log(`Character 1 Win Rate: ${((p1Wins / runsCount) * 100).toFixed(2)}%`);
    console.log(`Character 2 Win Rate: ${((p2Wins / runsCount) * 100).toFixed(2)}%`);
} else {

    let game = new GameManager(false, perRoundMode);
    game.startGame();

}