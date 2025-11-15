import mqtt from 'mqtt';

class MQTTService {
  private client: mqtt.MqttClient | null = null;
  private motorTraseiro: string | null = null;
  private motorDianteiro: string | null = null;

  connect() {
    if (this.client) return;

    this.client = mqtt.connect('wss://45d5ef4bd51d4d5c9e000547def436ec.s1.eu.hivemq.cloud:8884/mqtt', {
      username: 'RCCAR027',
      password: 'Blackwiy1'
    });

    this.client.on('connect', () => {
      console.log('MQTT Connected');
    });

    this.client.on('error', (err) => {
      console.error('MQTT Error:', err);
    });
  }

  disconnect() {
    if (this.client) {
      this.client.end();
      this.client = null;
    }
  }

  private enviarComando() {
    if (!this.client) return;

    if (this.motorTraseiro) {
      this.client.publish('carro/direcao', this.motorTraseiro);
    }
    if (this.motorDianteiro) {
      this.client.publish('carro/direcao', this.motorDianteiro);
    }
    if (!this.motorTraseiro && !this.motorDianteiro) {
      this.client.publish('carro/direcao', 'parar');
    }
  }

  pressionarTraseiro(cmd: string) {
    this.motorTraseiro = cmd;
    this.enviarComando();
  }

  soltarTraseiro(cmd: string) {
    if (this.motorTraseiro === cmd) {
      this.motorTraseiro = null;
    }
    this.enviarComando();
  }

  pressionarDianteiro(cmd: string) {
    this.motorDianteiro = cmd;
    this.enviarComando();
  }

  soltarDianteiro(cmd: string) {
    if (this.motorDianteiro === cmd) {
      this.motorDianteiro = null;
    }
    this.enviarComando();
  }

  stop() {
    this.motorTraseiro = null;
    this.motorDianteiro = null;
    this.enviarComando();
  }
}

export const mqttService = new MQTTService();
