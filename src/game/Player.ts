import * as THREE from 'three';
import { Lightsaber } from './Lightsaber';
import { CombatAction } from './types';

export class Player {
  public group: THREE.Group;
  public saber: Lightsaber;
  public health: number = 100;
  public action: CombatAction = 'idle';
  public speedMultiplier: number = 1;
  public damageMultiplier: number = 1;
  
  // Advanced Movement & Physics State
  public yVelocity: number = 0;
  public isGrounded: boolean = true;
  
  // Action states and cooldowns (in seconds)
  public isDashing: boolean = false;
  public dashTimer: number = 0;
  public dashDirection: THREE.Vector3 = new THREE.Vector3();
  public dashCooldown: number = 0;
  public readonly DASH_COOLDOWN_MAX = 2.0;

  public isHeavyAttacking: boolean = false;
  public heavyTimer: number = 0;
  public heavyCooldown: number = 0;
  public readonly HEAVY_COOLDOWN_MAX = 4.0;

  public isForcePushing: boolean = false;
  public forcePushTimer: number = 0;
  public forcePushCooldown: number = 0;
  public readonly FORCE_PUSH_COOLDOWN_MAX = 5.0;

  public isStunned: boolean = false;
  public stunTimer: number = 0;

  // Track once-per-activation logic
  public hasDealtHeavyDamage: boolean = false;
  public hasDealtForcePush: boolean = false;

  private targetRotation: THREE.Quaternion = new THREE.Quaternion();
  private moveSpeed: number = 3;
  
  // Mesh references for animation
  private bodyMesh: THREE.Mesh;
  private forceRing: THREE.Mesh;
  
  constructor(color: number, isEnemy: boolean = false) {
    this.group = new THREE.Group();
    this.saber = new Lightsaber(color);
    
    // Simple body placeholder
    const bodyGeo = new THREE.CapsuleGeometry(0.3, 1, 4, 8);
    const bodyMat = new THREE.MeshStandardMaterial({ 
      color: isEnemy ? 0xcc3333 : 0x3333cc,
      roughness: 0.4,
      metalness: 0.2
    });
    this.bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    this.bodyMesh.position.y = 0.8;
    this.group.add(this.bodyMesh);

    // Position saber relative to body
    this.saber.group.position.set(0.4, 1.2, 0.4);
    this.saber.group.rotation.x = Math.PI / 4;
    this.group.add(this.saber.group);

    // Force Push shockwave effect ring
    const ringGeo = new THREE.RingGeometry(0.1, 1, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: isEnemy ? 0xff4444 : 0x44ffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.forceRing = new THREE.Mesh(ringGeo, ringMat);
    this.forceRing.rotation.x = -Math.PI / 2;
    this.forceRing.position.y = 0.05; // just above floor
    this.forceRing.scale.set(0.01, 0.01, 0.01);
    this.group.add(this.forceRing);

    if (isEnemy) {
      this.group.position.z = -5;
      this.group.rotation.y = Math.PI;
    }
  }

  // Trigger abilities
  public jump() {
    if (this.isGrounded && !this.isStunned && !this.isDashing && !this.isHeavyAttacking && !this.isForcePushing) {
      this.yVelocity = 6.5;
      this.isGrounded = false;
      this.action = 'jump';
    }
  }

  public dash(dir: THREE.Vector3) {
    if (this.dashCooldown > 0 || this.isStunned || this.isDashing || this.isHeavyAttacking) return;
    
    this.isDashing = true;
    this.action = 'dash';
    this.dashTimer = 0.25; // 250ms active duration
    this.dashCooldown = this.DASH_COOLDOWN_MAX;

    // Use current movement direction or face forward
    if (dir.lengthSq() > 0.01) {
      this.dashDirection.copy(dir).normalize();
    } else {
      // Dash in direction player is looking
      this.dashDirection.set(0, 0, 1).applyQuaternion(this.group.quaternion).normalize();
    }
  }

  public heavyAttack() {
    if (this.heavyCooldown > 0 || this.isStunned || this.isDashing || this.isHeavyAttacking || this.isForcePushing) return;
    
    this.isHeavyAttacking = true;
    this.action = 'heavy';
    this.heavyTimer = 0.7; // 700ms full animation
    this.heavyCooldown = this.HEAVY_COOLDOWN_MAX;
    this.hasDealtHeavyDamage = false;
  }

  public forcePush() {
    if (this.forcePushCooldown > 0 || this.isStunned || this.isDashing || this.isHeavyAttacking || this.isForcePushing) return;

    this.isForcePushing = true;
    this.action = 'force_push';
    this.forcePushTimer = 0.4; // 400ms duration
    this.forcePushCooldown = this.FORCE_PUSH_COOLDOWN_MAX;
    this.hasDealtForcePush = false;
    
    // Reset ring visual scale
    this.forceRing.scale.set(0.1, 0.1, 0.1);
    (this.forceRing.material as THREE.MeshBasicMaterial).opacity = 0.8;
  }

  public stun(duration: number) {
    this.isStunned = true;
    this.action = 'idle';
    this.stunTimer = duration;
    this.isDashing = false;
    this.isHeavyAttacking = false;
    this.isForcePushing = false;
    if (this.bodyMesh) {
      this.bodyMesh.rotation.z = 0.3; // tilt to show stun
    }
  }

  public update(delta: number) {
    this.saber.update(delta);
    
    // Update cooldown timers
    if (this.dashCooldown > 0) this.dashCooldown -= delta;
    if (this.heavyCooldown > 0) this.heavyCooldown -= delta;
    if (this.forcePushCooldown > 0) this.forcePushCooldown -= delta;

    // Handle Stun
    if (this.isStunned) {
      this.stunTimer -= delta;
      if (this.stunTimer <= 0) {
        this.isStunned = false;
        if (this.bodyMesh) this.bodyMesh.rotation.z = 0;
      }
      // Hold saber drooping
      this.saber.group.rotation.set(Math.PI / 1.5, 0, 0);
      return;
    }

    // Handle Gravity / Vertical jump
    if (!this.isGrounded) {
      this.yVelocity -= 18 * delta; // standard gravity acceleration
      this.group.position.y += this.yVelocity * delta;
      
      // Land checking
      if (this.group.position.y <= 0) {
        this.group.position.y = 0;
        this.yVelocity = 0;
        this.isGrounded = true;
        if (this.action === 'jump') {
          this.action = 'idle';
        }
      }
    }

    // Handle Active Abilities updates
    if (this.isDashing) {
      this.dashTimer -= delta;
      // Dash speed multiplier (5x base speed)
      this.group.position.addScaledVector(this.dashDirection, 16 * delta);
      
      // Tilt body in dash direction
      this.bodyMesh.rotation.x = 0.4;
      this.saber.group.rotation.set(-Math.PI / 4, 0, 0);

      if (this.dashTimer <= 0) {
        this.isDashing = false;
        this.action = 'idle';
        this.bodyMesh.rotation.x = 0;
      }
      return; // Skip normal animations during dash
    }

    if (this.isHeavyAttacking) {
      this.heavyTimer -= delta;
      
      // Spin lightsaber dramatically (2 full spins around Y)
      const ratio = (0.7 - this.heavyTimer) / 0.7;
      this.saber.group.rotation.y = ratio * Math.PI * 4;
      this.saber.group.rotation.x = Math.PI / 3;

      if (this.heavyTimer <= 0) {
        this.isHeavyAttacking = false;
        this.action = 'idle';
      }
      return;
    }

    if (this.isForcePushing) {
      this.forcePushTimer -= delta;
      const progress = (0.4 - this.forcePushTimer) / 0.4;
      
      // Expand shockwave visual ring
      const currentScale = 0.1 + progress * 6.5;
      this.forceRing.scale.set(currentScale, currentScale, currentScale);
      (this.forceRing.material as THREE.MeshBasicMaterial).opacity = (1.0 - progress) * 0.9;
      
      // Lean body backward and raise saber
      this.bodyMesh.rotation.x = -0.3;
      this.saber.group.rotation.set(-Math.PI / 6, 0, 0);

      if (this.forcePushTimer <= 0) {
        this.isForcePushing = false;
        this.action = 'idle';
        this.bodyMesh.rotation.x = 0;
        // Reset ring to invisible
        (this.forceRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }
      return;
    }

    // Standard Combat & Idle Animations
    if (this.action === 'attack') {
        this.saber.group.rotation.x = Math.sin(Date.now() * 0.015) * 1.5;
        this.saber.group.rotation.y = 0;
        this.saber.group.rotation.z = 0;
    } else if (this.action === 'block') {
        this.saber.group.rotation.x = 0;
        this.saber.group.rotation.y = 0;
        this.saber.group.rotation.z = Math.PI / 2;
    } else if (this.action === 'jump') {
        this.saber.group.rotation.x = -Math.PI / 3;
        this.saber.group.rotation.y = 0;
        this.saber.group.rotation.z = 0;
    } else { // Idle
        this.saber.group.rotation.x = Math.PI / 4 + Math.sin(Date.now() * 0.002) * 0.1;
        this.saber.group.rotation.y = 0;
        this.saber.group.rotation.z = Math.sin(Date.now() * 0.003) * 0.1;
    }

    // Keep player within arena bounds (e.g. radius of 15)
    const distFromCenter = Math.sqrt(this.group.position.x * this.group.position.x + this.group.position.z * this.group.position.z);
    if (distFromCenter > 15) {
      const angle = Math.atan2(this.group.position.z, this.group.position.x);
      this.group.position.x = Math.cos(angle) * 15;
      this.group.position.z = Math.sin(angle) * 15;
    }
  }

  public move(dir: THREE.Vector3, delta: number) {
    if (this.isStunned || this.isDashing) return; // cannot move normally during dash or stun
    
    // Jump state has reduced mobility (80% speed)
    const airPenalty = this.isGrounded ? 1.0 : 0.8;
    this.group.position.addScaledVector(dir, this.moveSpeed * this.speedMultiplier * airPenalty * delta);
  }

  public face(target: THREE.Vector3) {
    if (this.isStunned || this.isDashing) return; // cannot rotate normally during dash or stun
    const lookTarget = new THREE.Vector3(target.x, this.group.position.y, target.z);
    this.group.lookAt(lookTarget);
  }
}

