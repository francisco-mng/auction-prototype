using System;
using System.Threading.Tasks;
using AuctionSystem.Api.Services;
using Xunit;

namespace AuctionSystem.Tests;

public class ResourceLockTests
{
    [Fact]
    public async Task LockAsync_SerializesConcurrentExecutions()
    {
        var lockManager = new ResourceLockManager();
        int counter = 0;
        int maxConcurrency = 0;
        int activeLocks = 0;

        var tasks = new Task[10];
        for (int i = 0; i < 10; i++)
        {
            tasks[i] = Task.Run(async () =>
            {
                using (await lockManager.LockAsync("listing:lot-101"))
                {
                    int currentActive = System.Threading.Interlocked.Increment(ref activeLocks);
                    if (currentActive > maxConcurrency)
                    {
                        maxConcurrency = currentActive;
                    }

                    await Task.Delay(20);
                    System.Threading.Interlocked.Increment(ref counter);

                    System.Threading.Interlocked.Decrement(ref activeLocks);
                }
            });
        }

        await Task.WhenAll(tasks);

        Assert.Equal(10, counter);
        Assert.Equal(1, maxConcurrency); // Proves lock serialization worked cleanly!
    }
}
