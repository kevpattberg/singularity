import datetime

def run():
    now = datetime.datetime.now().isoformat()
    print(f"job executed at {now}")

if __name__ == "__main__":
    run()
