import * as THREE from 'three';
import { Player } from './Player';

export type BotDifficulty = 'easy' | 'medium' | 'hard';

export class BotAI {
  private player: Player;
  private bot: Player;
  private state: 'approach' | 'retreat' | 'attack' | 'idle' = 'idle';
  private nextActionTime: number = 0;
  private difficulty: BotDifficulty;

  constructor(bot: Player, player: Player, difficulty: BotDifficulty = 'medium') {
    this.bot = bot;
    this.player = player;
    this.difficulty = difficulty;
  }

  public update(delta: number) {
    if (this.bot.isStunned) return; // Stunned bot does nothing

    const dist = this.bot.group.position.distanceTo(this.player.group.position);
    const now = Date.now();

    // Regular state updates based on reactSpeed
    if (now > this.nextActionTime) {
      if (dist > 4.5) {
        this.state = 'approach';
      } else if (dist < 1.3) {
        this.state = 'retreat';
      } else {
        const attackProb = this.difficulty === 'easy' ? 0.3 : (this.difficulty === 'hard' ? 0.7 : 0.5);
        this.state = Math.random() < attackProb ? 'attack' : 'idle';
      }

      const reactSpeed = this.difficulty === 'easy' ? 1200 : (this.difficulty === 'hard' ? 450 : 800);
      this.nextActionTime = now + reactSpeed + Math.random() * (reactSpeed / 2);

      // AI Special Moves decision-making based on difficulty
      if (this.difficulty === 'hard') {
        const rng = Math.random();

        // 1. Dash to catch up if far
        if (dist > 6 && this.bot.dashCooldown <= 0 && rng < 0.5) {
          const dashDir = new THREE.Vector3().subVectors(this.player.group.position, this.bot.group.position).normalize();
          this.bot.dash(dashDir);
        }
        // 2. Heavy Attack to break player's blocks
        else if (dist < 1.7 && this.player.action === 'block' && this.bot.heavyCooldown <= 0 && rng < 0.6) {
          this.bot.heavyAttack();
        }
        // 3. Force Push if player is attacking aggressively close
        else if (dist < 2.5 && this.player.action === 'attack' && this.bot.forcePushCooldown <= 0 && rng < 0.4) {
          this.bot.forcePush();
        }
        // 4. Dodge with dash if player is using heavy attack
        else if (dist < 2 && this.player.action === 'heavy' && this.bot.dashCooldown <= 0 && rng < 0.7) {
          const escapeDir = new THREE.Vector3().subVectors(this.bot.group.position, this.player.group.position).normalize();
          // Add some perpendicular variation to make the dodge look cool
          escapeDir.x += (Math.random() - 0.5) * 0.5;
          escapeDir.z += (Math.random() - 0.5) * 0.5;
          escapeDir.normalize();
          this.bot.dash(escapeDir);
        }
        // 5. Jump occasionally to evade basic attacks
        else if (dist < 2.2 && this.player.action === 'attack' && rng < 0.25) {
          this.bot.jump();
        }
      } 
      else if (this.difficulty === 'medium') {
        const rng = Math.random();

        // Medium AI has moderate triggers for special moves
        if (dist > 6 && this.bot.dashCooldown <= 0 && rng < 0.25) {
          const dashDir = new THREE.Vector3().subVectors(this.player.group.position, this.bot.group.position).normalize();
          this.bot.dash(dashDir);
        } 
        else if (dist < 1.6 && this.player.action === 'block' && this.bot.heavyCooldown <= 0 && rng < 0.3) {
          this.bot.heavyAttack();
        } 
        else if (dist < 2.2 && this.player.action === 'attack' && this.bot.forcePushCooldown <= 0 && rng < 0.2) {
          this.bot.forcePush();
        }
      }
    }

    // Move logic
    const moveDir = new THREE.Vector3();
    if (this.state === 'approach' && !this.bot.isDashing && !this.bot.isHeavyAttacking && !this.bot.isForcePushing) {
      moveDir.subVectors(this.player.group.position, this.bot.group.position).normalize();
    } else if (this.state === 'retreat' && !this.bot.isDashing && !this.bot.isHeavyAttacking && !this.bot.isForcePushing) {
      moveDir.subVectors(this.bot.group.position, this.player.group.position).normalize();
    }

    const speedMult = this.difficulty === 'easy' ? 0.75 : (this.difficulty === 'hard' ? 1.25 : 1.0);
    this.bot.move(moveDir, delta * speedMult);
    
    // Standard combat overrides
    if (!this.bot.isDashing && !this.bot.isHeavyAttacking && !this.bot.isForcePushing) {
      if (this.difficulty === 'hard' && this.state === 'idle' && dist < 1.8 && Math.random() < 0.5) {
        this.bot.action = 'block';
      } else {
        this.bot.action = this.state === 'attack' ? 'attack' : 'idle';
      }
    }
    
    this.bot.saber.toggle(true);
  }
}

